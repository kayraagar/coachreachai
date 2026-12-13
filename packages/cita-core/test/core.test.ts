import { test } from "node:test";
import assert from "node:assert/strict";
import {
  istanbulDate, addDays, isoWeekday, weekStart,
  validateExam, computeNet, netSeries, subjectWeakness, subjectNetBreakdown, EXAM_RULES,
  generateWeekPlan, planSummary, parsePlanEdit, applyPlanEdits, subjectPool, validateProfile, netSections, weakerSection, type OnboardingProfile,
  computeStreak, evaluateBadges, weeklyTargetStatus,
  effectiveTier, applyBillingEvent, planUpgrade, trialEligible, renewingCount, hasFeature, type Subscription,
  validateOps, checkFresh,
  recurringPatterns, analysisPreview, validateReviewItem, nextReviewDate, type MistakeRecord,
} from "../src/index.ts";

test("Istanbul day boundary: 21:00 UTC is next day in Istanbul (UTC+3)", () => {
  assert.equal(istanbulDate(new Date("2026-11-14T20:59:00Z")), "2026-11-14");
  assert.equal(istanbulDate(new Date("2026-11-14T21:00:00Z")), "2026-11-15");
  assert.equal(isoWeekday("2026-11-16"), 1);
  assert.equal(weekStart("2026-11-15"), "2026-11-09");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("exam question totals match official structure", () => {
  const sum = (t: "YKS" | "LGS", type: string) =>
    EXAM_RULES[t].find((r) => r.type === type)!.subjects.reduce((s, x) => s + x.questions, 0);
  assert.equal(sum("YKS", "TYT"), 120);
  assert.equal(sum("YKS", "AYT"), 160);
  assert.equal(sum("YKS", "YDT"), 80);
  assert.equal(sum("LGS", "LGS"), 90);
});

test("exam validation enforces totals, subjects and penalties", () => {
  const ok = validateExam("YKS", "TYT", [{ subject: "Matematik", correct: 30, wrong: 8 }]);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.rows[0].blank, 2);
    assert.equal(ok.rows[0].net, 28);
  }
  assert.equal(validateExam("YKS", "TYT", [{ subject: "Fizik", correct: 6, wrong: 2 }]).ok, false);
  assert.equal(validateExam("YKS", "TYT", [{ subject: "Edebiyat", correct: 1, wrong: 0 }]).ok, false);
  assert.equal(validateExam("LGS", "Sayısal", [{ subject: "Matematik", correct: 10, wrong: 3, blank: 2 }]).ok, false);
  const lgs = validateExam("LGS", "Sayısal", [{ subject: "Matematik", correct: 15, wrong: 3, blank: 2 }]);
  assert.ok(lgs.ok && lgs.rows[0].net === 14);
  assert.equal(validateExam("YKS", "LGS", []).ok, false);
  assert.equal(validateExam("YKS", "Branş", [{ subject: "Matematik", correct: 20, wrong: 4 }], 40).ok, true);
  assert.equal(validateExam("YKS", "Branş", [{ subject: "Matematik", correct: 20, wrong: 4 }]).ok, false);
  assert.equal(computeNet(10, 3, 3), 9);
  assert.equal(validateExam("YKS", "TYT", [{ subject: "Türkçe", correct: -1, wrong: 0 }]).ok, false);
});

test("net series never mixes exam types; branch compared per subject", () => {
  const mk = (id: string, type: string, date: string, subject: string, c: number, w: number) => ({
    id, exam_type: type, exam_date: date, name: id,
    results: [{ subject, correct: c, wrong: w, blank: 0, net: c - w / 4 }],
  });
  const series = netSeries([
    mk("a", "TYT", "2026-10-01", "Matematik", 20, 4),
    mk("b", "AYT", "2026-10-02", "Matematik (AYT)", 10, 4),
    mk("c", "TYT", "2026-10-08", "Matematik", 24, 4),
    mk("d", "Branş", "2026-10-09", "Fizik", 5, 0),
    mk("e", "Branş", "2026-10-10", "Kimya", 5, 0),
  ]);
  const tyt = series.find((s) => s.key === "TYT")!;
  assert.equal(tyt.points.length, 2);
  assert.equal(tyt.delta, 4);
  assert.equal(series.find((s) => s.key === "AYT")!.delta, null);
  assert.equal(series.filter((s) => s.key.startsWith("Branş")).length, 2);
  const weak = subjectWeakness(
    [mk("a", "TYT", "2026-10-01", "Matematik", 20, 4), mk("c", "TYT", "2026-10-08", "Matematik", 24, 4)],
    "TYT",
  );
  assert.equal(weak[0].level, "subject");
});

const yks: OnboardingProfile = {
  track: "YKS", field: "SAY", focus: "TYT+AYT", goal: "Tıp", level: "orta",
  weakSubjects: ["Matematik"], availability: [120, 120, 90, 120, 60, 240, 0],
};

test("plan generator: deterministic full week, rest days respected, minutes fit availability", () => {
  const a = generateWeekPlan(yks, "2026-11-16");
  const b = generateWeekPlan(yks, "2026-11-16");
  assert.deepEqual(a, b);
  assert.deepEqual(a.restDays, ["2026-11-22"]);
  for (let d = 0; d < 7; d++) {
    const date = addDays("2026-11-16", d);
    const mins = a.tasks.filter((t) => t.date === date).reduce((s, t) => s + t.minutes, 0);
    assert.equal(mins, yks.availability[d], `day ${d}`);
  }
  assert.ok(a.tasks.some((t) => t.kind === "deneme"), "weekly exam on long day");
  assert.ok(a.tasks.every((t) => t.title.length > 0 && t.minutes > 0));
  assert.equal(new Set(a.tasks.map((t) => t.key)).size, a.tasks.length);
});

test("plan generator LGS uses LGS subjects only", () => {
  const p = generateWeekPlan({ track: "LGS", goal: "Fen lisesi", level: "başlangıç", weakSubjects: [], availability: [60, 60, 60, 60, 60, 180, 0] }, "2026-11-16");
  const allowed = new Set(["Matematik", "Fen Bilimleri", "Türkçe", "T.C. İnkılap Tarihi", "Din Kültürü", "Yabancı Dil"]);
  for (const t of p.tasks) if (t.subject) assert.ok(allowed.has(t.subject), t.subject);
  assert.ok(p.tasks.some((t) => t.kind === "deneme" && t.minutes === 155));
});

test("plan edit parser: Turkish day/duration/subject requests", () => {
  const pool = subjectPool(yks);
  assert.deepEqual(parsePlanEdit("Cumartesi çalışamam", pool).edits, [{ type: "set_day_minutes", days: [5], minutes: 0 }]);
  assert.deepEqual(parsePlanEdit("pazar 2 saat çalışabilirim", pool).edits, [{ type: "set_day_minutes", days: [6], minutes: 120 }]);
  assert.deepEqual(parsePlanEdit("pazartesi 1,5 saat", pool).edits, [{ type: "set_day_minutes", days: [0], minutes: 90 }]);
  assert.ok(parsePlanEdit("matematiği artır", pool).edits.some((e) => e.type === "boost_subject" && e.subject === "Matematik"));
  assert.equal(parsePlanEdit("hava güzel", pool).understood, false);
  const plan = generateWeekPlan(applyPlanEdits(yks, parsePlanEdit("Cumartesi çalışamam", pool).edits), "2026-11-16");
  assert.ok(plan.restDays.includes("2026-11-21"));
  assert.equal(plan.tasks.filter((t) => t.date === "2026-11-21").length, 0);
  assert.ok(validateProfile({ ...yks, availability: [0, 0, 0, 0, 0, 0, 0] }).length > 0);
});

test("streak: rest days neutral, today incomplete does not break", () => {
  const days = [
    { date: "2026-11-09", planned: 3, completed: 1 },
    { date: "2026-11-10", planned: 3, completed: 2 },
    { date: "2026-11-11", planned: 0, completed: 0 },
    { date: "2026-11-12", planned: 2, completed: 1 },
    { date: "2026-11-13", planned: 2, completed: 0 },
  ];
  assert.deepEqual(computeStreak(days, "2026-11-13"), { current: 3, best: 3 });
  assert.deepEqual(computeStreak(days, "2026-11-14"), { current: 0, best: 3 });
  assert.deepEqual(computeStreak([], "2026-11-14"), { current: 0, best: 0 });
});

test("badges come from real events with evidence", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ date: addDays("2026-11-02", i % 7), completed: i < 8 }));
  const targets = ["2026-10-19", "2026-10-26", "2026-11-02"].map((w) => ({ weekStart: w, targetMinutes: 100 }));
  const minutes = targets.map((t) => ({ date: addDays(t.weekStart, 2), minutes: 120 }));
  const awards = evaluateBadges({ today: "2026-11-14", exams: [{ id: "x", exam_date: "2026-11-01" }], firstPlanDate: "2026-11-02", planItems: items, targets, minutes });
  assert.deepEqual(awards.map((a) => a.key).sort(), ["first_exam", "first_week", "three_weekly_goals"]);
  assert.equal(evaluateBadges({ today: "2026-11-05", exams: [], firstPlanDate: "2026-11-02", planItems: items, targets: [], minutes: [] }).length, 0);
  assert.equal(weeklyTargetStatus({ weekStart: "2026-11-09", targetMinutes: 100 }, [{ date: "2026-11-10", minutes: 50 }]).pct, 50);
});

test("entitlements: trial, cancel keeps access to period end, refund revokes, upgrade avoids double renewal", () => {
  const now = new Date("2026-11-14T10:00:00Z");
  let s = applyBillingEvent(null, { type: "trial_started", tier: "plus", at: "2026-11-10T10:00:00Z", days: 14 })!;
  assert.equal(effectiveTier([s], now), "plus");
  assert.equal(trialEligible({ trialUsed: true, subs: [], now }), false);
  assert.equal(trialEligible({ trialUsed: false, subs: [s], now }), false);
  s = applyBillingEvent(s, { type: "cancel_auto_renew", at: "2026-11-12T00:00:00Z" })!;
  assert.equal(effectiveTier([s], now), "plus");
  assert.equal(effectiveTier([s], new Date("2026-11-25T00:00:00Z")), "free");
  assert.equal(effectiveTier([applyBillingEvent(s, { type: "refunded", at: "2026-11-13T00:00:00Z" })!], now), "free");
  const plus: Subscription = { tier: "plus", status: "active", expiresAt: "2026-12-01T00:00:00Z", willRenew: true };
  assert.equal(planUpgrade([plus], "bire_bir", now).kind, "store_upgrade");
  const after = [{ ...plus, willRenew: false, status: "canceled" as const }, { tier: "bire_bir" as const, status: "active" as const, expiresAt: "2026-12-14T00:00:00Z", willRenew: true }];
  assert.equal(renewingCount(after, now), 1);
  assert.equal(effectiveTier(after, now), "bire_bir");
  assert.equal(hasFeature("free", "notebook"), false);
  assert.equal(hasFeature("bire_bir", "notebook"), true);
  const grace = applyBillingEvent(plus, { type: "billing_issue", at: "2026-12-01T00:00:00Z", graceDays: 16 })!;
  assert.equal(effectiveTier([grace], new Date("2026-12-10T00:00:00Z")), "plus");
});

test("proposal ops validation and stale detection", () => {
  const ops = [
    { op: "update", id: "r1", before: { date: "2026-11-16", title: "Mat", minutes: 50 }, after: { date: "2026-11-16", title: "Mat", minutes: 30 } },
    { op: "add", after: { date: "2026-11-16", title: "Yanlış analizi", minutes: 20 } },
  ];
  const v = validateOps(ops);
  assert.ok(v.ok);
  if (!v.ok) return;
  assert.equal(checkFresh([{ id: "r1", date: "2026-11-16", title: "Mat", minutes: 50 }], v.ops).fresh, true);
  assert.equal(checkFresh([{ id: "r1", date: "2026-11-16", title: "Mat", minutes: 40 }], v.ops).fresh, false);
  assert.equal(checkFresh([], v.ops).fresh, false);
  assert.equal(validateOps([{ op: "drop" }]).ok, false);
  assert.equal(validateOps([ops[0], ops[0]]).ok, false);
});

test("mistake patterns need confirmed evidence; preview never fabricates", () => {
  const m = (id: string, et: MistakeRecord["error_type"], confirmed = true, topic: string | null = "Problemler"): MistakeRecord => ({
    id, created_at: "2026-11-10", subject: "Matematik", topic, error_type: et, error_type_confirmed: confirmed,
  });
  assert.equal(recurringPatterns([m("1", "islem"), m("2", "islem"), m("3", "islem", false)]).length, 0);
  const p = recurringPatterns([m("1", "islem"), m("2", "islem"), m("3", "islem", true, "Sayılar")]);
  assert.equal(p.length, 1);
  assert.equal(p[0].topic, null);
  assert.deepEqual(p[0].evidenceIds, ["1", "2", "3"]);
  assert.equal(analysisPreview({ mistakes: [], exams: [], studyMinutes: [] }).kind, "insufficient");
  assert.equal(analysisPreview({ mistakes: [m("1", "islem"), m("2", "islem"), m("4", "islem")], exams: [], studyMinutes: [] }).kind, "mistake_pattern");
  const sm = ["2026-11-10", "2026-11-11", "2026-11-12"].map((date) => ({ date, minutes: 60, subject: "Fizik" }));
  assert.equal(analysisPreview({ mistakes: [], exams: [], studyMinutes: sm }).kind, "study_time");
});

test("review items validated and next review scheduled", () => {
  const good = { kind: "similar" as const, prompt: "2x + 3 = 11 ise x kaçtır?", choices: ["2", "3", "4", "5"], answer: "4", solutionSteps: ["2x = 8", "x = 4"], skill: "birinci dereceden denklem" };
  assert.deepEqual(validateReviewItem(good), []);
  assert.ok(validateReviewItem({ ...good, answer: "7" }).length > 0);
  assert.ok(validateReviewItem({ ...good, solutionSteps: ["x=4"] }).length > 0);
  assert.equal(nextReviewDate("2026-11-14", [0, 1, 2].map((i) => ({ itemIndex: i, correct: true, usedHint: false, independentSteps: 2 }))).intervalDays, 7);
  const some = nextReviewDate("2026-11-14", [
    { itemIndex: 0, correct: true, usedHint: true, independentSteps: 1 },
    { itemIndex: 1, correct: false, usedHint: false, independentSteps: 0 },
    { itemIndex: 2, correct: true, usedHint: false, independentSteps: 2 },
  ]);
  assert.equal(some.intervalDays, 1);
});

test("plan: TYT and AYT nets shift weight and weekly exam toward the weaker section", () => {
  const tytMinutes = (p: OnboardingProfile) =>
    generateWeekPlan(p, "2026-11-16").tasks.filter((t) => t.subject && !t.subject.includes("(AYT)")).reduce((s, t) => s + t.minutes, 0);
  const examTitle = (p: OnboardingProfile) => generateWeekPlan(p, "2026-11-16").tasks.find((t) => t.kind === "deneme")?.title ?? "";
  const tytWeak: OnboardingProfile = { ...yks, weakSubjects: [], lastNets: { TYT: 45, AYT: 50 } }; // %37.5 vs %62.5
  const aytWeak: OnboardingProfile = { ...yks, weakSubjects: [], lastNets: { TYT: 95, AYT: 15 } }; // %79 vs %19
  assert.equal(weakerSection(tytWeak), "TYT");
  assert.equal(weakerSection(aytWeak), "AYT");
  assert.ok(tytMinutes(tytWeak) > tytMinutes(aytWeak), "TYT geride olunca TYT dersleri daha çok yer almalı");
  assert.match(examTitle(tytWeak), /^TYT denemesi/);
  assert.match(examTitle(aytWeak), /^AYT denemesi/);
  // Net yoksa eski davranış (deterministik, TYT denemesi).
  assert.equal(weakerSection({ ...yks }), null);
  assert.match(examTitle({ ...yks, weakSubjects: [] }), /^TYT denemesi/);
});

test("plan: net sections per exam and net validation", () => {
  assert.deepEqual(netSections({ track: "YKS", focus: "TYT+AYT" }), ["TYT", "AYT"]);
  assert.deepEqual(netSections({ track: "YKS", focus: "AYT" }), ["AYT"]);
  assert.deepEqual(netSections({ track: "LGS" }), ["LGS"]);
  assert.equal(validateProfile({ ...yks, lastNets: { TYT: 80.5, AYT: 40 } }).length, 0);
  assert.ok(validateProfile({ ...yks, lastNets: { TYT: 130 } }).length > 0, "TYT 120 üzerinden");
  assert.ok(validateProfile({ ...yks, lastNets: { AYT: 81 } }).length > 0, "AYT 80 üzerinden");
});

test("exams: subject net breakdown compares with the previous exam of the same type", () => {
  const ex = (id: string, type: string, date: string, rows: [string, number, number, number, number][]) => ({
    id, exam_type: type, exam_date: date, name: id,
    results: rows.map(([subject, correct, wrong, blank, net]) => ({ subject, correct, wrong, blank, net })),
  });
  const exams = [
    ex("t1", "TYT", "2026-11-01", [["Matematik", 20, 8, 12, 18], ["Türkçe", 30, 4, 6, 29]]),
    ex("a1", "AYT", "2026-11-05", [["Matematik (AYT)", 10, 4, 26, 9]]),
    ex("t2", "TYT", "2026-11-08", [["Matematik", 24, 4, 12, 23], ["Türkçe", 30, 8, 2, 28]]),
    ex("b1", "Branş", "2026-11-09", [["Fizik", 5, 1, 1, 4.75]]),
  ];
  const b = subjectNetBreakdown(exams, ["TYT", "AYT"])!;
  assert.equal(b.examType, "TYT");
  assert.equal(b.examDate, "2026-11-08", "branş denemesi atlanır, en yeni tam deneme seçilir");
  const mat = b.subjects.find((s) => s.subject === "Matematik")!;
  assert.deepEqual([mat.net, mat.prevNet, mat.questions], [23, 18, 40]);
  assert.equal(b.subjects.find((s) => s.subject === "Türkçe")!.prevNet, 29);
  assert.equal(subjectNetBreakdown(exams, ["AYT"])!.subjects[0].prevNet, null, "AYT için önceki AYT yok");
  assert.equal(subjectNetBreakdown([]), null);
});

// ---------------------------------------------------------------------------
// Dönem planı, eksik konular, hedef net, çalışma tarzı
// ---------------------------------------------------------------------------
import { generateSeasonPlan, nextExamDate, seasonPhases, topicsFor, sectionNeed } from "../src/index.ts";

const baseYks = (): OnboardingProfile => ({
  track: "YKS", field: "SAY", focus: "TYT+AYT", goal: "", level: "orta", weakSubjects: [],
  availability: [120, 120, 120, 120, 120, 240, 0],
});

test("sınav tarihleri: 2027 YKS 19 Haziran, LGS 13 Haziran", () => {
  assert.equal(nextExamDate("YKS", "2026-11-25"), "2027-06-19");
  assert.equal(nextExamDate("LGS", "2026-11-25"), "2027-06-13");
  assert.equal(nextExamDate("YKS", "2027-07-01"), "2028-06-19");
});

test("hedef okul/bölüm metni programı değiştirmez", () => {
  const a = generateWeekPlan({ ...baseYks(), goal: "İTÜ Bilgisayar" }, "2026-11-26");
  const b = generateWeekPlan({ ...baseYks(), goal: "Tıp" }, "2026-11-26");
  assert.deepEqual(a, b);
});

test("dönem fazları: konu → tekrar → deneme, son haftalar deneme kampı", () => {
  const ph = seasonPhases(29);
  assert.equal(ph.length, 29);
  assert.equal(ph[0], "konu");
  assert.equal(ph[28], "deneme");
  assert.ok(ph.indexOf("tekrar") > 0 && ph.indexOf("tekrar") < ph.indexOf("deneme"));
});

test("dönem planı sınavdan önceki güne kadar sürer ve seçilen eksik konular konu çalışmasına girer", () => {
  const weakTopics = topicsFor("YKS", "Matematik (AYT)").slice(0, 6).map((topic) => ({ subject: "Matematik (AYT)", topic }));
  const s = generateSeasonPlan({ ...baseYks(), weakTopics }, "2026-11-26", "2027-06-19");
  const all = s.weeks.flatMap((w) => w.tasks);
  assert.ok(all.every((t) => t.date < "2027-06-19"), "sınav günü ve sonrası boş");
  const studied = new Set(all.filter((t) => t.kind === "konu").map((t) => t.topic));
  for (const w of weakTopics) assert.ok(studied.has(w.topic), `eksik konu planlandı: ${w.topic}`);
  assert.equal(s.topicsLeft, 0);
  assert.deepEqual(s.weeks[0].tasks, generateWeekPlan({ ...baseYks(), weakTopics }, "2026-11-26").tasks, "ilk hafta = haftalık önizleme");
  const last = s.weeks[s.weeks.length - 1];
  assert.equal(last.phase, "deneme");
  const kamp = s.weeks.filter((w) => w.phase === "deneme");
  const konuHafta = s.weeks.find((w) => w.phase === "konu")!;
  const denemePerWeek = (ws: typeof s.weeks) => ws.flatMap((w) => w.tasks).filter((t) => t.kind === "deneme").length / ws.length;
  assert.ok(denemePerWeek(kamp) > denemePerWeek([konuHafta]), "deneme kampında daha sık deneme");
});

test("hedef netle kapatılacak fark büyük olan oturum daha çok zaman alır", () => {
  const tyt = (p: OnboardingProfile) => planSummary(generateWeekPlan(p, "2026-11-26")).bySubject
    .filter(([s]) => !s.includes("(AYT)")).reduce((x, [, m]) => x + m, 0);
  const tytBehind = { ...baseYks(), lastNets: { TYT: 50, AYT: 40 }, targetNets: { TYT: 100, AYT: 45 } };
  const aytBehind = { ...baseYks(), lastNets: { TYT: 95, AYT: 20 }, targetNets: { TYT: 100, AYT: 65 } };
  assert.ok(tyt(tytBehind) > tyt(aytBehind));
  assert.equal(sectionNeed(tytBehind, "TYT"), 50 / 120);
  assert.equal(sectionNeed({ lastNets: null, targetNets: null }, "TYT"), null);
});

test("çalışma tarzı: soru odaklıda soru bloğu, konu odaklıda konu bloğu fazla", () => {
  const kinds = (style: "soru" | "konu") => {
    const t = generateWeekPlan({ ...baseYks(), studyStyle: style }, "2026-11-26").tasks;
    return { soru: t.filter((x) => x.kind === "soru").length, konu: t.filter((x) => x.kind === "konu").length };
  };
  assert.ok(kinds("soru").soru > kinds("soru").konu);
  assert.ok(kinds("konu").konu > kinds("konu").soru);
});

test("çok eksik konusu olan ders daha çok zaman alır", () => {
  const fizik = topicsFor("YKS", "Fizik (AYT)").map((topic) => ({ subject: "Fizik (AYT)", topic }));
  const kimya1 = [{ subject: "Kimya (AYT)", topic: topicsFor("YKS", "Kimya (AYT)")[0] }];
  const m = new Map(planSummary(generateWeekPlan({ ...baseYks(), weakTopics: [...fizik, ...kimya1] }, "2026-11-26")).bySubject);
  assert.ok((m.get("Fizik (AYT)") ?? 0) > (m.get("Kimya (AYT)") ?? 0));
});

test("LGS konu listesi ve ders adları havuzla eşleşir", () => {
  for (const s of ["Matematik", "Fen Bilimleri", "Türkçe", "T.C. İnkılap Tarihi", "Din Kültürü", "Yabancı Dil"]) {
    assert.ok(topicsFor("LGS", s).length > 0, s);
  }
});

test("çok eksik konu: konu blokları artar ve hepsi deneme kampından önce biter", () => {
  const all = ["Matematik (AYT)", "Fizik (AYT)", "Kimya (AYT)", "Biyoloji (AYT)", "Matematik", "Türkçe"]
    .flatMap((s) => topicsFor("YKS", s).map((topic) => ({ subject: s, topic })));
  const s = generateSeasonPlan({ ...baseYks(), studyStyle: "soru", weakTopics: all }, "2026-11-26", "2027-06-19");
  assert.equal(s.topicsLeft, 0, `${all.length} konu bitmeli`);
  const lastKonu = Math.max(...s.weeks.filter((w) => w.newTopics.length).map((w) => w.index));
  assert.ok(s.weeks[lastKonu].phase !== "deneme");
});

test("soru sayısı ortalama sürelere göre: Matematik 2,5 dk, Türkçe/fen 1,5 dk", async () => {
  const { questionCount, blockMinutes } = await import("../src/index.ts");
  assert.equal(questionCount("Matematik", 50), 20);
  assert.equal(questionCount("Matematik (AYT)", 50), 20);
  assert.equal(questionCount("Türkçe", 45), 30);
  assert.equal(questionCount("Fizik (AYT)", 30), 20);
  const p = { ...baseYks(), weakSubjects: ["Fizik (AYT)"], weakTopics: [{ subject: "Fizik (AYT)", topic: "Optik" }], level: "başlangıç" as const };
  assert.equal(blockMinutes(p, "konu", "Fizik (AYT)", "Optik"), 70, "eksik + zorlanılan + başlangıç");
  assert.equal(blockMinutes(p, "konu", "Kimya (AYT)", "Gazlar"), 40, "eksik seçilmemiş konu");
  const week = generateWeekPlan({ ...baseYks() }, "2026-11-26");
  for (const t of week.tasks.filter((x) => x.kind === "soru")) {
    const n = Number(t.title.match(/(\d+) soru/)![1]);
    assert.equal(n, questionCount(t.subject, t.minutes), t.title);
  }
});

test("App Store abonelik durumu: aktif, iptal edilmiş, ek süre, yeniden deneme, süresi dolmuş, iade", async () => {
  const { appleSubscriptionState } = await import("../src/index.ts");
  const now = Date.parse("2026-12-01T12:00:00Z");
  const tx = { productId: "cita_plus_monthly", originalTransactionId: "1", transactionId: "2", expiresDate: now + 5 * 864e5 };
  assert.equal(appleSubscriptionState(tx, { autoRenewStatus: 1 }, now).status, "active");
  const c = appleSubscriptionState(tx, { autoRenewStatus: 0 }, now);
  assert.equal(c.status, "canceled"); assert.equal(c.willRenew, false);
  const past = { ...tx, expiresDate: now - 864e5 };
  assert.equal(appleSubscriptionState(past, { autoRenewStatus: 1, gracePeriodExpiresDate: now + 3 * 864e5 }, now).status, "grace");
  assert.equal(appleSubscriptionState(past, { autoRenewStatus: 1, isInBillingRetryPeriod: true }, now).status, "billing_retry");
  assert.equal(appleSubscriptionState(past, { autoRenewStatus: 1 }, now).status, "expired");
  const r = appleSubscriptionState({ ...tx, revocationDate: now - 1000 }, { autoRenewStatus: 1 }, now);
  assert.equal(r.status, "refunded"); assert.equal(r.willRenew, false);
  assert.equal(appleSubscriptionState(tx, null, now).status, "active", "yenileme bilgisi yoksa açık varsayılır");
});

test("Sınava kadar Çita+: yenilenmez, sınav sonuna kadar açık, iade edilirse kapanır", async () => {
  const { appleSubscriptionState, STORE_PRODUCTS, EXAM_PASS_PRODUCT, EXAM_PASS_ENDS_AT } = await import("../src/index.ts");
  assert.equal(STORE_PRODUCTS[EXAM_PASS_PRODUCT], "plus");
  const now = Date.parse("2026-12-12T12:00:00Z");
  const tx = { productId: EXAM_PASS_PRODUCT, originalTransactionId: "9", transactionId: "9" }; // Apple expiresDate göndermez
  const s = appleSubscriptionState(tx, null, now);
  assert.equal(s.status, "active");
  assert.equal(s.willRenew, false);
  assert.equal(s.expiresAt, new Date(EXAM_PASS_ENDS_AT).toISOString());
  assert.equal(appleSubscriptionState(tx, null, Date.parse("2027-07-01T12:00:00Z")).status, "expired");
  const r = appleSubscriptionState({ ...tx, revocationDate: now + 1000 }, null, now + 2000);
  assert.equal(r.status, "refunded");
});

test("Sınava kadar fiyatı: basamaklar, en az %20 avantaj, Mayıs ortasında satış biter", async () => {
  const { examPassPrice, EXAM_PASS_PRICES } = await import("../src/index.ts");
  assert.equal(examPassPrice("2026-12-12")?.tl, "1.999,99");
  assert.equal(examPassPrice("2027-02-01")?.tl, "1.399,99");
  assert.equal(examPassPrice("2027-05-15"), null);
  for (const p of EXAM_PASS_PRICES) {
    const first = examPassPrice(p.from)!;
    assert.ok(first.savingPct >= 35, `${p.from} ilk gün %${first.savingPct}`);
    const dayBefore = new Date(Date.parse(`${p.from}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
    const prev = examPassPrice(dayBefore);
    if (prev && dayBefore >= EXAM_PASS_PRICES[0].from) assert.ok(prev.savingPct >= 20, `${dayBefore} son gün %${prev.savingPct}`);
  }
});

test("Google Play abonelik ve tek seferlik ürün durumu", async () => {
  const { playSubscriptionState, playProductState, playOriginalOrderId, EXAM_PASS_PRODUCT, EXAM_PASS_ENDS_AT } = await import("../src/index.ts");
  const now = Date.parse("2026-12-12T12:00:00Z");
  const later = new Date(now + 10 * 864e5).toISOString();
  const sub = (state: string, autoRenew = true, expiry = later) => ({ subscriptionState: state, lineItems: [{ productId: "cita_plus_monthly", expiryTime: expiry, autoRenewingPlan: { autoRenewEnabled: autoRenew } }] });
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_ACTIVE"), now).status, "active");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_ACTIVE", false), now).status, "canceled");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_CANCELED", false), now).status, "canceled");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_IN_GRACE_PERIOD"), now).status, "grace");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_ON_HOLD"), now).status, "billing_retry");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_EXPIRED"), now).status, "expired");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_PENDING"), now).status, "expired");
  assert.equal(playSubscriptionState(sub("SUBSCRIPTION_STATE_ACTIVE"), now).productId, "cita_plus_monthly");
  assert.equal(playOriginalOrderId("GPA.1234-5678-9012-34567..3"), "GPA.1234-5678-9012-34567");
  const ok = playProductState(EXAM_PASS_PRODUCT, { purchaseState: 0 }, now)!;
  assert.equal(ok.status, "active"); assert.equal(ok.expiresAt, new Date(EXAM_PASS_ENDS_AT).toISOString()); assert.equal(ok.willRenew, false);
  assert.equal(playProductState(EXAM_PASS_PRODUCT, { purchaseState: 1 }, now)!.status, "refunded");
  assert.equal(playProductState(EXAM_PASS_PRODUCT, { purchaseState: 2 }, now)!.status, "expired");
  assert.equal(playProductState("bilinmeyen", { purchaseState: 0 }, now), null);
});
