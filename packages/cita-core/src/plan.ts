/**
 * Kişisel program üretici (haftalık ve sınava kadar dönem planı) ve doğal dil düzenleyici.
 *
 * Programı belirleyenler: şu anki ve hedef netler, müsait çalışma süresi,
 * zorlanılan dersler, seçilen eksik konular, çalışma tarzı ve sınava kalan süre.
 * Hedef okul/bölüm metni (goal) programı ETKİLEMEZ; yalnızca motivasyon için saklanır.
 *
 * Tamamen deterministiktir: aynı girdi daima aynı programı verir. Böylece
 * hesap açmadan gösterilen önizleme ile kaydedilen program birebir aynıdır
 * ve sunucu aynı girdiyle yeniden üretip doğrulayabilir.
 */
import { addDays, isIsoDate, weekdayName } from "./time.ts";
import type { Track } from "./exams.ts";
import { topicsFor } from "./topics.ts";

export type YksField = "SAY" | "EA" | "SÖZ" | "DİL";
export type YksFocus = "TYT" | "AYT" | "TYT+AYT" | "YDT";
export type Level = "başlangıç" | "orta" | "iyi";
export type NetSection = "TYT" | "AYT" | "YDT" | "LGS";

/** Oturum başına en yüksek net (soru sayısı). */
export const NET_MAX: Record<NetSection, number> = { TYT: 120, AYT: 80, YDT: 80, LGS: 90 };

/** Profil için sorulacak net oturumları: TYT+AYT odakta ikisi ayrı ayrı. */
export function netSections(p: Pick<OnboardingProfile, "track" | "focus">): NetSection[] {
  if (p.track === "LGS") return ["LGS"];
  if (p.focus === "TYT") return ["TYT"];
  if (p.focus === "AYT") return ["AYT"];
  if (p.focus === "YDT") return ["YDT", "TYT"];
  return ["TYT", "AYT"];
}

/**
 * TYT ile AYT arasındaki başarı farkı (yüzde olarak). Pozitif: AYT daha iyi → TYT geride.
 * İki net de yoksa null.
 */
export function tytAytGap(p: OnboardingProfile): number | null {
  const t = p.lastNets?.TYT, a = p.lastNets?.AYT;
  if (t == null || a == null) return null;
  return a / NET_MAX.AYT - t / NET_MAX.TYT;
}

/** Hangi oturum geride? (Programda ağırlık ve haftalık deneme bu oturuma kayar.) */
export function weakerSection(p: OnboardingProfile): "TYT" | "AYT" | null {
  const gap = tytAytGap(p);
  if (gap === null || Math.abs(gap) < 0.08) return null;
  return gap > 0 ? "TYT" : "AYT";
}

export type StudyStyle = "soru" | "konu";

export type OnboardingProfile = {
  track: Track;
  field?: YksField | null;
  focus?: YksFocus | null;
  /** Hedef okul/bölüm (isteğe bağlı). Programı etkilemez. */
  goal: string;
  level: Level;
  weakSubjects: string[];
  /** Öğrencinin seçtiği eksik konular (konu çalışması bunlardan, bu sırayla planlanır). */
  weakTopics?: { subject: string; topic: string }[];
  /** Son deneme netleri, oturum bazında (YKS'de TYT ve AYT ayrı). Programın ağırlığını belirler. */
  lastNets?: Partial<Record<NetSection, number>> | null;
  /** Hedef netler, oturum bazında. Şu anki netle arasındaki fark ağırlığı belirler. */
  targetNets?: Partial<Record<NetSection, number>> | null;
  /** Soru çözüm odaklı mı, konu çalışma odaklı mı? */
  studyStyle?: StudyStyle | null;
  /** Pazartesi→Pazar dakika; 0 = planlı dinlenme günü. */
  availability: number[];
  /** Haftalık deneme istemiyorsa true. */
  noExam?: boolean;
  /** Ders ağırlığı çarpanları (düzenleme isteklerinden). */
  boosts?: Record<string, number>;
};

export type TaskKind = "konu" | "soru" | "tekrar" | "deneme" | "analiz";

export type PlanTask = {
  key: string;
  date: string;
  subject: string | null;
  topic: string | null;
  kind: TaskKind;
  title: string;
  minutes: number;
};

export type WeekPlan = { startDate: string; tasks: PlanTask[]; restDays: string[] };

const KIND_LABEL: Record<TaskKind, string> = {
  konu: "konu çalışması",
  soru: "soru çözümü",
  tekrar: "tekrar",
  deneme: "deneme",
  analiz: "yanlış analizi",
};

type Weighted = { subject: string; weight: number };

const LGS_POOL: Weighted[] = [
  { subject: "Matematik", weight: 3 },
  { subject: "Fen Bilimleri", weight: 3 },
  { subject: "Türkçe", weight: 3 },
  { subject: "T.C. İnkılap Tarihi", weight: 1 },
  { subject: "Din Kültürü", weight: 1 },
  { subject: "Yabancı Dil", weight: 1 },
];
const TYT_POOL: Weighted[] = [
  { subject: "Türkçe", weight: 3 },
  { subject: "Matematik", weight: 3 },
  { subject: "Fizik", weight: 1 },
  { subject: "Kimya", weight: 1 },
  { subject: "Biyoloji", weight: 1 },
  { subject: "Tarih", weight: 1 },
  { subject: "Coğrafya", weight: 1 },
  { subject: "Felsefe", weight: 0.5 },
  { subject: "Din Kültürü", weight: 0.5 },
];
const AYT_POOL: Record<YksField, Weighted[]> = {
  SAY: [
    { subject: "Matematik (AYT)", weight: 3 },
    { subject: "Fizik (AYT)", weight: 2 },
    { subject: "Kimya (AYT)", weight: 2 },
    { subject: "Biyoloji (AYT)", weight: 2 },
  ],
  EA: [
    { subject: "Matematik (AYT)", weight: 3 },
    { subject: "Edebiyat", weight: 2 },
    { subject: "Tarih (AYT)", weight: 1.5 },
    { subject: "Coğrafya (AYT)", weight: 1 },
  ],
  SÖZ: [
    { subject: "Edebiyat", weight: 3 },
    { subject: "Tarih (AYT)", weight: 2 },
    { subject: "Coğrafya (AYT)", weight: 2 },
    { subject: "Felsefe Grubu (AYT)", weight: 1 },
    { subject: "Din Kültürü (AYT)", weight: 0.5 },
  ],
  DİL: [{ subject: "Yabancı Dil (YDT)", weight: 4 }],
};

export const EXAM_MINUTES: Record<string, number> = { TYT: 165, AYT: 180, YDT: 180, LGS: 155 };

export function subjectPool(p: OnboardingProfile): Weighted[] {
  let pool: Weighted[];
  if (p.track === "LGS") pool = LGS_POOL;
  else {
    const field = p.field ?? "SAY";
    const focus = p.focus ?? "TYT+AYT";
    if (focus === "TYT") pool = TYT_POOL;
    else if (focus === "AYT") pool = AYT_POOL[field];
    else if (focus === "YDT") pool = [...AYT_POOL.DİL, ...TYT_POOL.map((w) => ({ ...w, weight: w.weight * 0.3 }))];
    else {
      // Varsayılan TYT 0.6 : AYT 1. Hedef net verildiyse kapatılacak farka göre,
      // yoksa iki oturumun göreli başarısına göre geride kalana kaydır.
      const needT = sectionNeed(p, "TYT"), needA = sectionNeed(p, "AYT");
      const gap = tytAytGap(p);
      const tytFactor =
        needT !== null && needA !== null
          ? Math.min(1.2, Math.max(0.35, (0.6 * (needT + 0.05)) / (needA + 0.05)))
          : gap === null ? 0.6 : Math.min(1, Math.max(0.35, 0.6 + gap * 1.6));
      pool = [...TYT_POOL.map((w) => ({ ...w, weight: w.weight * tytFactor })), ...AYT_POOL[field]];
    }
  }
  const weak = new Set(p.weakSubjects ?? []);
  // Eksik konu oranı: çok eksiği olan derse daha çok zaman (0.6×–1.4×). Hiç seçim yoksa etkisiz.
  const picked = p.weakTopics ?? [];
  const missingRatio = (subject: string) => {
    const all = topicsFor(p.track, subject).length;
    return all ? picked.filter((t) => t.subject === subject).length / all : 0;
  };
  return pool
    .map((w) => ({
      subject: w.subject,
      weight: w.weight * (weak.has(w.subject) ? 2 : 1) * (picked.length ? 0.6 + 0.8 * missingRatio(w.subject) : 1) * (p.boosts?.[w.subject] ?? 1),
    }))
    .filter((w) => w.weight > 0);
}

/**
 * Bir oturumda kapatılacak fark (0–1, en yüksek nete oranla). Hedef net yoksa null.
 * Şu anki net bilinmiyorsa 0'dan başlanmış sayılır.
 */
export function sectionNeed(p: Pick<OnboardingProfile, "lastNets" | "targetNets">, sec: NetSection): number | null {
  const target = p.targetNets?.[sec];
  if (target == null) return null;
  const now = p.lastNets?.[sec] ?? 0;
  return Math.max(0, target - now) / NET_MAX[sec];
}

function examTypeFor(p: OnboardingProfile): string {
  if (p.track === "LGS") return "LGS";
  if (p.focus === "AYT") return "AYT";
  if (p.focus === "YDT") return "YDT";
  if (p.focus === "TYT") return "TYT";
  return weakerSection(p) ?? "TYT";
}

/** Smooth weighted round-robin: deterministik ve dengeli ders sırası. */
function makePicker(pool: Weighted[]) {
  const current = pool.map(() => 0);
  const total = pool.reduce((s, w) => s + w.weight, 0);
  return (avoid: Set<string>): string => {
    for (let i = 0; i < pool.length; i++) current[i] += pool[i].weight;
    const order = pool.map((_, i) => i).sort((a, b) => current[b] - current[a] || a - b);
    const idx = order.find((i) => !avoid.has(pool[i].subject)) ?? order[0];
    current[idx] -= total;
    return pool[idx].subject;
  };
}

export function validateProfile(p: OnboardingProfile): string[] {
  const errors: string[] = [];
  if (p.track !== "YKS" && p.track !== "LGS") errors.push("Sınav YKS veya LGS olmalı.");
  if (!Array.isArray(p.availability) || p.availability.length !== 7) errors.push("Haftanın 7 günü için süre gerekli.");
  else if (p.availability.some((m) => !Number.isInteger(m) || m < 0 || m > 720)) errors.push("Günlük süre 0–720 dakika olmalı.");
  else if (p.availability.every((m) => m === 0)) errors.push("En az bir gün çalışma süresi gir.");
  if (p.track === "YKS" && p.field && !["SAY", "EA", "SÖZ", "DİL"].includes(p.field)) errors.push("Geçersiz alan.");
  if (typeof p.goal !== "string" || p.goal.length > 200) errors.push("Hedef en fazla 200 karakter.");
  for (const [label, nets] of [["", p.lastNets], ["hedef ", p.targetNets]] as const) {
    for (const [k, v] of Object.entries(nets ?? {})) {
      const max = NET_MAX[k as NetSection];
      if (max === undefined) errors.push(`Geçersiz net oturumu: ${k}.`);
      else if (typeof v !== "number" || !Number.isFinite(v) || v < -max / 4 || v > max) errors.push(`${k} ${label}neti ${max} üzerinden olmalı.`);
    }
  }
  if (p.studyStyle != null && p.studyStyle !== "soru" && p.studyStyle !== "konu") errors.push("Geçersiz çalışma tarzı.");
  if ((p.weakTopics?.length ?? 0) > 400) errors.push("Çok fazla eksik konu.");
  return errors;
}

export type Phase = "konu" | "tekrar" | "deneme";
export const PHASE_LABEL: Record<Phase, string> = {
  konu: "Konu tamamlama",
  tekrar: "Tekrar ve soru",
  deneme: "Deneme kampı",
};

/** Haftalar arasında taşınan durum: kalan eksik konular, tekrar sırası, son çalışılan konu. */
type PlanCursor = {
  queue: Map<string, string[]>;
  review: Map<string, number>;
  lastStudied: Map<string, string>;
  kindToggle: Map<string, number>;
  pick: (avoid: Set<string>) => string;
};

function newCursor(p: OnboardingProfile): PlanCursor {
  const queue = new Map<string, string[]>();
  if ((p.weakTopics ?? []).length) {
    for (const t of p.weakTopics ?? []) queue.set(t.subject, [...(queue.get(t.subject) ?? []), t.topic]);
  } else {
    // Eksik konu seçilmediyse (atlandıysa) her dersin konuları müfredat sırasıyla çalışılır.
    for (const w of subjectPool(p)) queue.set(w.subject, [...topicsFor(p.track, w.subject)]);
  }
  return { queue, review: new Map(), lastStudied: new Map(), kindToggle: new Map(), pick: makePicker(subjectPool(p)) };
}

/**
 * Tekrar/soru için sıradaki konu (döngüsel): önce çalışılmış eksik konular, sonra dersin
 * diğer konuları. Henüz konu çalışması yapılmamış (kuyrukta bekleyen) konular atlanır.
 */
function reviewTopic(p: OnboardingProfile, c: PlanCursor, subject: string): string | null {
  const waiting = new Set(c.queue.get(subject) ?? []);
  const missing = (p.weakTopics ?? []).filter((t) => t.subject === subject).map((t) => t.topic);
  const rest = topicsFor(p.track, subject).filter((t) => !missing.includes(t));
  const all = [...missing, ...rest].filter((t) => !waiting.has(t));
  if (!all.length) return null;
  const i = c.review.get(subject) ?? 0;
  c.review.set(subject, i + 1);
  return all[i % all.length];
}

/**
 * Ortalama soru çözme süresi (dakika/soru): Matematik ve geometri 2,5; Türkçe, fen,
 * sosyal, edebiyat ve dil 1,5. Soru bloklarında soru sayısı buna göre hesaplanır.
 */
export function minutesPerQuestion(subject: string | null): number {
  return subject && /^Matematik/.test(subject) ? 2.5 : 1.5;
}

/** Bir soru bloğunda çözülecek soru sayısı (5'in katı, en az 5). */
export function questionCount(subject: string | null, minutes: number): number {
  return Math.max(5, Math.round(minutes / minutesPerQuestion(subject) / 5) * 5);
}

/**
 * Blok süresi duruma göre: eksik konu çalışması 50 dk (zorlanılan derste +10,
 * başlangıç seviyesinde +10, iyi seviyede −10); eksik seçilmemiş konu 40 dk;
 * tekrar 35 dk; soru çözümü 50 dk.
 */
export function blockMinutes(p: OnboardingProfile, kind: TaskKind, subject: string, topic: string | null): number {
  if (kind === "konu") {
    const missing = (p.weakTopics ?? []).some((t) => t.subject === subject && t.topic === topic);
    if (!missing) return 40;
    let m = 50;
    if (p.weakSubjects?.includes(subject)) m += 10;
    if (p.level === "başlangıç") m += 10;
    if (p.level === "iyi") m -= 10;
    return m;
  }
  if (kind === "tekrar") return 35;
  return 50;
}

/**
 * Faz ve çalışma tarzına göre ders bloğu türü sırası. Eksik konular kalan sürede
 * bitmeyecekse konu bloklarının payı artırılır (tarz tercihinden önce sınava yetişmek gelir).
 * pace = haftada bitirilmesi gereken konu / haftalık yaklaşık blok sayısı.
 */
function kindPattern(p: OnboardingProfile, phase: Phase, pace: number): TaskKind[] {
  if (phase === "deneme") return ["soru", "soru", "tekrar"];
  const base: TaskKind[] =
    phase === "tekrar"
      ? p.studyStyle === "konu" ? ["tekrar", "soru"] : ["soru", "soru", "tekrar"]
      : p.studyStyle === "soru" ? ["konu", "soru", "soru"] : p.studyStyle === "konu" ? ["konu", "konu", "soru"] : ["konu", "soru"];
  if (pace <= 0) return base;
  const options: TaskKind[][] = [base, ["konu", "soru", "soru"], ["konu", "soru"], ["konu", "konu", "soru"], ["konu"]];
  const share = (k: TaskKind[]) => k.filter((x) => x === "konu").length / k.length;
  return options.find((o) => share(o) >= pace) ?? ["konu"];
}

function examTypesFor(p: OnboardingProfile, phase: Phase): string[] {
  const main = examTypeFor(p);
  if (phase !== "deneme") return [main];
  // Deneme kampı: haftada iki deneme; TYT+AYT odakta iki oturum da.
  if (p.track === "YKS" && (p.focus ?? "TYT+AYT") === "TYT+AYT") return ["TYT", "AYT"];
  return [main, main];
}

function buildWeek(p: OnboardingProfile, startDate: string, c: PlanCursor, phase: Phase, lastDate: string | null, konuWeeksLeft = 0): WeekPlan {
  const tasks: PlanTask[] = [];
  const restDays: string[] = [];
  const exams = p.noExam ? [] : examTypesFor(p, phase);

  // Deneme günleri: süresi yeten en uzun günler (hafta sonu öncelikli), her güne en fazla bir deneme.
  // Tam deneme sığmazsa (ör. deneme kampında ikinci oturum) aynı oturumdan 60 dk'lık kısa branş denemesi.
  const examDays = new Map<number, { title: string; minutes: number }>();
  const freeDays = (min: number) =>
    [5, 6, 4, 3, 2, 1, 0]
      .filter((x) => !examDays.has(x) && p.availability[x] >= min && (!lastDate || addDays(startDate, x) <= lastDate))
      .sort((a, b) => p.availability[b] - p.availability[a] || b - a);
  exams.forEach((et, i) => {
    const full = freeDays(EXAM_MINUTES[et])[0];
    if (full !== undefined) examDays.set(full, { title: `${et} denemesi (süre tutarak)`, minutes: EXAM_MINUTES[et] });
    else if (i > 0) {
      const short = freeDays(90)[0];
      if (short !== undefined) examDays.set(short, { title: `${et} branş denemesi (kısa, süre tutarak)`, minutes: 60 });
    }
  });
  // Kalan eksik konuların kalan konu/tekrar haftalarına yetişmesi için gereken konu bloğu oranı.
  const queued = [...c.queue.values()].reduce((x, q) => x + q.length, 0);
  const blocksPerWeek = Math.max(1, Math.floor(p.availability.reduce((x, m) => x + m, 0) / 55));
  // 1,5 güvenlik payı: bazı konu blokları o gün uygun ders kalmadığı için soruya döner.
  const pace = konuWeeksLeft > 0 && queued > 0 && (p.weakTopics ?? []).length ? (1.5 * queued) / konuWeeksLeft / blocksPerWeek : 0;
  const pattern = kindPattern(p, phase, pace);
  let analysisPending = false;

  for (let d = 0; d < 7; d++) {
    const date = addDays(startDate, d);
    if (lastDate && date > lastDate) break;
    let remaining = p.availability[d];
    if (remaining <= 0) {
      restDays.push(date);
      continue;
    }
    const dayTasks: PlanTask[] = [];
    const push = (t: Omit<PlanTask, "key" | "date">) => dayTasks.push({ ...t, key: `${date}-${dayTasks.length}`, date });

    const exam = examDays.get(d);
    if (exam) {
      push({ subject: null, topic: null, kind: "deneme", title: exam.title, minutes: exam.minutes });
      remaining -= exam.minutes;
      analysisPending = true;
      if (remaining >= 30) {
        push({ subject: null, topic: null, kind: "analiz", title: "Deneme yanlış analizi", minutes: Math.min(45, remaining) });
        remaining -= Math.min(45, remaining);
        analysisPending = false;
      }
    } else if (analysisPending && remaining >= 30) {
      push({ subject: null, topic: null, kind: "analiz", title: "Deneme yanlış analizi", minutes: 30 });
      remaining -= 30;
      analysisPending = false;
    }

    // Uzun günlerde gün sonu tekrarı.
    const reserveReview = remaining >= 90 ? 20 : 0;
    remaining -= reserveReview;

    const used = new Set<string>();
    while (remaining >= 20) {
      // Tür sırası tüm bloklar boyunca döner (her ders haftada az blok aldığı için ders başına değil).
      const toggle = c.kindToggle.get("*") ?? 0;
      c.kindToggle.set("*", toggle + 1);
      let kind = pattern[toggle % pattern.length];
      let subject = c.pick(used);
      if (kind === "konu" && !(c.queue.get(subject)?.length)) {
        // Konu bloğu, eksik konusu kalan derse gider (en çok konusu bekleyen; bugün henüz çalışılmamış).
        const alt = [...c.queue.entries()]
          .filter(([sub, q]) => q.length && !used.has(sub))
          .sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0], "tr"))[0];
        if (alt) subject = alt[0];
      }
      used.add(subject);
      let topic: string | null = null;
      if (kind === "konu") {
        const q = c.queue.get(subject);
        if (q?.length) topic = q.shift()!;
        else {
          // Bu derste çalışılacak eksik konu yok: tarzına göre soru ya da tekrar.
          kind = p.studyStyle === "konu" ? "tekrar" : "soru";
          topic = reviewTopic(p, c, subject);
        }
        if (kind === "konu" && topic) c.lastStudied.set(subject, topic);
      } else if (kind === "soru") {
        topic = phase === "konu" ? (c.lastStudied.get(subject) ?? reviewTopic(p, c, subject)) : reviewTopic(p, c, subject);
      } else {
        topic = reviewTopic(p, c, subject);
      }
      // Blok süresi duruma göre; kalan 20 dk'nın altına düşecekse günün kalanı bu bloğa verilir.
      const want = blockMinutes(p, kind, subject, topic);
      const block = remaining >= want + 20 ? want : remaining;
      const detail = kind === "soru" ? `${questionCount(subject, block)} soru` : KIND_LABEL[kind];
      push({ subject, topic, kind, title: `${subject}${topic ? ` · ${topic}` : ""} — ${detail}`, minutes: block });
      remaining -= block;
    }
    if (remaining > 0 && dayTasks.length) {
      const last = dayTasks[dayTasks.length - 1];
      if (last.kind !== "deneme") last.minutes += remaining;
    }
    if (reserveReview) push({ subject: null, topic: null, kind: "tekrar", title: "Günün tekrarı ve hata notları", minutes: reserveReview });
    tasks.push(...dayTasks);
  }
  return { startDate, tasks, restDays };
}

/** İlk haftanın programı (tanışma önizlemesi ve ücretsiz paket). Dönem planının ilk haftasıyla aynıdır. */
export function generateWeekPlan(p: OnboardingProfile, startDate: string): WeekPlan {
  if (!isIsoDate(startDate)) throw new Error("startDate YYYY-MM-DD olmalı");
  const errors = validateProfile(p);
  if (errors.length) throw new Error(errors.join(" "));
  return buildWeek(p, startDate, newCursor(p), "konu", null);
}

export type SeasonWeek = WeekPlan & {
  index: number;
  endDate: string;
  phase: Phase;
  /** Bu hafta ilk kez çalışılan eksik konular ("Matematik · Türev"). */
  newTopics: string[];
  totalMinutes: number;
};
export type SeasonPhase = { phase: Phase; startDate: string; endDate: string; weeks: number };
export type SeasonPlan = { startDate: string; examDate: string; weeks: SeasonWeek[]; phases: SeasonPhase[]; topicsLeft: number };

/** Kalan hafta sayısına göre fazlar: son ~%15 deneme kampı (en az 1), öncesi ~%25 tekrar, gerisi konu. */
export function seasonPhases(totalWeeks: number): Phase[] {
  if (totalWeeks <= 0) return [];
  if (totalWeeks <= 2) return Array(totalWeeks).fill("deneme");
  const deneme = Math.max(1, Math.min(6, Math.round(totalWeeks * 0.15)));
  const tekrar = Math.max(1, Math.round(totalWeeks * 0.25));
  const konu = Math.max(0, totalWeeks - deneme - tekrar);
  return [...Array(konu).fill("konu"), ...Array(tekrar).fill("tekrar"), ...Array(deneme).fill("deneme")];
}

/**
 * Sınav gününe kadar dönem planı. Haftalar startDate'ten itibaren 7'şer gün;
 * son hafta sınavdan önceki güne kadar kısalır. Eksik konular konu fazına,
 * ders ağırlığına göre yayılır; kalanı tekrar fazında da işlenir.
 */
export function generateSeasonPlan(p: OnboardingProfile, startDate: string, examDate: string): SeasonPlan {
  if (!isIsoDate(startDate) || !isIsoDate(examDate)) throw new Error("Tarihler YYYY-MM-DD olmalı");
  const errors = validateProfile(p);
  if (errors.length) throw new Error(errors.join(" "));
  const lastDate = addDays(examDate, -1);
  const days = Math.round((Date.parse(`${examDate}T12:00:00Z`) - Date.parse(`${startDate}T12:00:00Z`)) / 86_400_000);
  const totalWeeks = Math.max(1, Math.ceil(days / 7));
  const phases = seasonPhases(totalWeeks);
  const c = newCursor(p);
  const weeks: SeasonWeek[] = [];
  for (let i = 0; i < totalWeeks; i++) {
    const start = addDays(startDate, i * 7);
    if (start > lastDate) break;
    const phase = phases[i] ?? "deneme";
    // Konu ve tekrar haftalarında eksik konular bitirilir; deneme kampında yeni konu açılmaz.
    const konuWeeksLeft = phases.slice(i).filter((x) => x !== "deneme").length;
    const w = buildWeek(p, start, c, phase, lastDate, konuWeeksLeft);
    const end = addDays(start, 6) > lastDate ? lastDate : addDays(start, 6);
    weeks.push({
      ...w,
      index: i,
      endDate: end,
      phase,
      newTopics: w.tasks.filter((t) => t.kind === "konu" && t.topic && t.subject).map((t) => `${t.subject} · ${t.topic}`),
      totalMinutes: w.tasks.reduce((s, t) => s + t.minutes, 0),
    });
  }
  const grouped: SeasonPhase[] = [];
  for (const w of weeks) {
    const g = grouped[grouped.length - 1];
    if (g && g.phase === w.phase) {
      g.endDate = w.endDate;
      g.weeks++;
    } else grouped.push({ phase: w.phase, startDate: w.startDate, endDate: w.endDate, weeks: 1 });
  }
  const topicsLeft = [...c.queue.values()].reduce((s, q) => s + q.length, 0);
  return { startDate, examDate, weeks, phases: grouped, topicsLeft };
}

/** Dönem planındaki görevlerden bir tarih aralığına düşenler (Pazartesi başlangıçlı takvim haftası için). */
export function seasonTasksBetween(season: SeasonPlan, from: string, to: string): PlanTask[] {
  return season.weeks.flatMap((w) => w.tasks).filter((t) => t.date >= from && t.date <= to);
}

export function planSummary(plan: WeekPlan) {
  const total = plan.tasks.reduce((s, t) => s + t.minutes, 0);
  const bySubject = new Map<string, number>();
  for (const t of plan.tasks) if (t.subject) bySubject.set(t.subject, (bySubject.get(t.subject) ?? 0) + t.minutes);
  return {
    totalMinutes: total,
    studyDays: 7 - plan.restDays.length,
    bySubject: [...bySubject.entries()].sort((a, b) => b[1] - a[1]),
  };
}

// ---------------------------------------------------------------------------
// Doğal dil düzenleme ("Cumartesi çalışamam", "Pazar 2 saat", "matematiği artır")
// ---------------------------------------------------------------------------

const ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
export function normalizeTr(s: string): string {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşüâîû]/g, (c) => ASCII[c] ?? c)
    .replace(/\s+/g, " ")
    .trim();
}

const DAY_WORDS: [string, number[]][] = [
  ["hafta sonu", [5, 6]],
  ["haftasonu", [5, 6]],
  ["hafta ici", [0, 1, 2, 3, 4]],
  ["haftaici", [0, 1, 2, 3, 4]],
  ["pazartesi", [0]],
  ["cumartesi", [5]],
  ["carsamba", [2]],
  ["persembe", [3]],
  ["sali", [1]],
  ["cuma", [4]],
  ["pazar", [6]],
];

const NEGATIVE = ["calisamam", "calismayacagim", "calismam", "musait degil", "bos degil", "olmaz", "izinli", "dinlen", "tatil", "istemiyorum", "yok"];
const MORE = ["artir", "daha fazla", "daha cok", "agirlik ver", "fazla olsun", "cok olsun"];
const LESS = ["azalt", "daha az", "az olsun", "cikar"];

export type PlanEdit =
  | { type: "set_day_minutes"; days: number[]; minutes: number }
  | { type: "boost_subject"; subject: string; factor: number }
  | { type: "no_exam" };

export type EditParse = { edits: PlanEdit[]; understood: boolean; reply: string };

function findDays(text: string): { days: number[]; rest: string } {
  let rest = ` ${text} `;
  const days: number[] = [];
  for (const [word, idx] of DAY_WORDS) {
    const re = new RegExp(`(^|[^a-z])${word}([a-z]*)`, "g");
    if (re.test(rest)) {
      days.push(...idx);
      rest = rest.replace(new RegExp(`(^|[^a-z])${word}([a-z]*)`, "g"), " ");
    }
  }
  return { days: [...new Set(days)].sort(), rest };
}

function findMinutes(text: string): number | null {
  if (/yarim saat/.test(text)) return 30;
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(saat|sa\b|dk|dakika)/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return Math.round(m[2].startsWith("d") ? n : n * 60);
}

export function parsePlanEdit(input: string, pool: Weighted[]): EditParse {
  const text = normalizeTr(input);
  const edits: PlanEdit[] = [];
  const { days, rest } = findDays(text);
  const minutes = findMinutes(text);
  const negative = NEGATIVE.some((w) => rest.includes(w));

  if (/deneme/.test(text) && negative) edits.push({ type: "no_exam" });
  else if (days.length && negative) edits.push({ type: "set_day_minutes", days, minutes: 0 });
  else if (days.length && minutes !== null) edits.push({ type: "set_day_minutes", days, minutes: Math.min(720, minutes) });

  for (const w of pool) {
    const key = normalizeTr(w.subject.replace(/\s*\(.*\)/, ""));
    const stem = key.slice(0, Math.max(4, Math.min(key.length, 6)));
    if (!text.includes(stem)) continue;
    if (MORE.some((m) => text.includes(m))) edits.push({ type: "boost_subject", subject: w.subject, factor: 1.6 });
    else if (LESS.some((m) => text.includes(m))) edits.push({ type: "boost_subject", subject: w.subject, factor: 0.5 });
  }

  if (!edits.length) {
    return {
      edits,
      understood: false,
      reply: "Bunu tam anlayamadım. Örnek: 'Cumartesi çalışamam', 'Pazar 2 saat', 'Matematiği artır' ya da 'Deneme olmasın'.",
    };
  }
  const parts = edits.map((e) => {
    if (e.type === "no_exam") return "haftalık denemeyi çıkardım";
    if (e.type === "boost_subject") return `${e.subject} ${e.factor > 1 ? "ağırlığını artırdım" : "ağırlığını azalttım"}`;
    const names = e.days.map((d) => weekdayName(addDays("2024-01-01", d))).join(", ");
    return e.minutes === 0 ? `${names} dinlenme günü oldu` : `${names} ${e.minutes} dakika oldu`;
  });
  return { edits, understood: true, reply: `Tamam: ${parts.join("; ")}.` };
}

export function applyPlanEdits(p: OnboardingProfile, edits: PlanEdit[]): OnboardingProfile {
  const next: OnboardingProfile = { ...p, availability: [...p.availability], boosts: { ...(p.boosts ?? {}) } };
  for (const e of edits) {
    if (e.type === "no_exam") next.noExam = true;
    else if (e.type === "set_day_minutes") for (const d of e.days) next.availability[d] = e.minutes;
    else next.boosts![e.subject] = Math.min(4, Math.max(0.25, (next.boosts![e.subject] ?? 1) * e.factor));
  }
  return next;
}
