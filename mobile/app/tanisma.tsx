/**
 * Maskotla hesapsız tanışma sohbeti: sınav → (YKS: alan, odak) → hedef (isteğe bağlı,
 * programı etkilemez) → seviye → şu anki net → hedef net → zorlanılan dersler →
 * çalışma tarzı → müsaitlik. Seçenekler sohbetin içinde, öğrencinin mesaj
 * tarafında (sağda) çıkar. Sonra eksik konu seçimi (/konular) gelir.
 */
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Animated, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import {
  NET_MAX, netSections, subjectPool, weakerSection, WEEKDAY_NAMES,
  type Level, type NetSection, type OnboardingProfile, type StudyStyle, type YksField, type YksFocus,
} from "@cita/core";
import { CitaBubble, UserBubble } from "@/components/Chat";
import { Appear, haptic, usePress } from "@/components/motion";
import { Button, Chip, Field, ProgressBar, Row } from "@/components/ui";
import { colors, fonts, radius, space, type } from "@/lib/theme";
import { defaultStartDate, saveDraft } from "@/lib/draft";

type Step = "track" | "field" | "focus" | "goal" | "level" | "net" | "target" | "weak" | "style" | "availability" | "custom";
type Msg = { from: "cita" | "me"; text: string };

const PRESETS: { label: string; value: number[] }[] = [
  { label: "Hafta içi 1 saat, hafta sonu 3 saat", value: [60, 60, 60, 60, 60, 180, 180] },
  { label: "Hafta içi 2 saat, cumartesi 4 saat, pazar dinlenme", value: [120, 120, 120, 120, 120, 240, 0] },
  { label: "Her gün 1,5 saat, pazar dinlenme", value: [90, 90, 90, 90, 90, 90, 0] },
  { label: "Hafta içi 3 saat, hafta sonu 5 saat", value: [180, 180, 180, 180, 180, 300, 300] },
];

const QUESTIONS: Record<Step, string> = {
  track: "Selam, ben Çita! Hangi sınava hazırlanıyorsun?",
  field: "Alanın hangisi?",
  focus: "Şu an hangi oturuma odaklanalım?",
  goal: "Hedefin ne?", // sınava göre: goalQuestion()
  level: "Kendini şu an nerede görüyorsun?",
  net: "Son deneme netin var mı?", // sınava göre: netQuestion()
  target: "Hedef netin kaç?", // sınava göre: targetQuestion()
  weak: "Seni en çok hangi dersler zorluyor? Birden fazla seçebilirsin.",
  style: "Çalışma tarzın hangisine daha uygun?",
  availability: "Haftada ne kadar vaktin var? Dinlenme günü de planın parçası.",
  custom: "Gün gün ayarla. 0 dakika = dinlenme günü.",
};

/** Hedef örnekleri sınava göre: LGS'de lise, YKS'de sıralama/bölüm. */
const GOAL_EXAMPLES: Record<"YKS" | "LGS", string[]> = {
  LGS: ["Atatürk Fen Lisesi", "Kabataş Erkek Lisesi", "Galatasaray Lisesi", "İstanbul Erkek Lisesi"],
  YKS: ["İlk 1000", "İTÜ Bilgisayar", "Boğaziçi İşletme", "Tıp fakültesi"],
};

function goalQuestion(track: "YKS" | "LGS") {
  const [a, b] = GOAL_EXAMPLES[track];
  return `Hedefin ne? '${a}', '${b}' gibi. Motivasyonun için not alıyorum; programı netlerine göre kuracağım.`;
}

function netQuestion(p: OnboardingProfile) {
  const secs = netSections(p);
  if (secs.length > 1) return `Son deneme netlerin var mı? ${secs.join(" ve ")} netini ayrı ayrı yaz. Yoksa geçebilirsin.`;
  return `Son ${secs[0]} deneme netin var mı? Yoksa geçebilirsin, sorun değil.`;
}

function targetQuestion(p: OnboardingProfile) {
  const secs = netSections(p);
  return `Peki hedef netin kaç? ${secs.length > 1 ? `${secs.join(" ve ")} için ayrı ayrı yaz. ` : ""}Programı şu anki netinle hedefin arasındaki farka göre kuracağım.`;
}

const fmtNet = (n: number) => String(n).replace(".", ",");
const parseNet = (t: string) => (t.trim() === "" ? null : Number(t.replace(",", ".")));

function netFeedback(p: OnboardingProfile): string | undefined {
  const weak = weakerSection(p);
  if (weak) {
    const other = weak === "TYT" ? "AYT" : "TYT";
    return `${weak} tarafın ${other}'ye göre biraz geride, not aldım.`;
  }
  return "Tamam, not aldım.";
}

function targetFeedback(p: OnboardingProfile): string {
  const parts = netSections(p)
    .filter((k) => p.targetNets?.[k] != null)
    .map((k) => {
      const now = p.lastNets?.[k];
      const gap = now == null ? null : Math.max(0, p.targetNets![k]! - now);
      return gap == null ? `${k} hedefin ${fmtNet(p.targetNets![k]!)}` : `${k}'de ${fmtNet(Math.round(gap * 100) / 100)} net`;
    });
  if (!parts.length) return "Tamam.";
  const hasGap = netSections(p).some((k) => p.lastNets?.[k] != null);
  return hasGap ? `Hedefe ${parts.join(", ")} var. Farkı en büyük olan tarafa daha çok zaman ayıracağım.` : `${parts.join(", ")}. Not aldım.`;
}

/** Sağda, öğrencinin tarafında duran seçenek balonu. */
function Choice({ label, onPress, selected, badge }: { label: string; onPress: () => void; selected?: boolean; badge?: number }) {
  const { pressed, onPressIn, onPressOut } = usePress("tap");
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] });
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityState={{ selected }}>
      <Animated.View
        style={{
          transform: [{ scale }],
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: radius.lg,
          borderBottomRightRadius: 6,
          borderWidth: 1.5,
          borderColor: selected ? colors.orange : "rgba(255,138,51,0.55)",
          backgroundColor: selected ? "rgba(255,122,26,0.22)" : "rgba(255,122,26,0.07)",
        }}
      >
        {badge ? (
          <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: colors.orangeInk, fontFamily: fonts.extrabold, fontSize: 11 }}>{badge}</Text>
          </View>
        ) : null}
        <Text style={{ color: selected ? colors.text : colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 14.5 }}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Seçenek grubu: sağa yaslı, yukarıdan kayarak gelir. */
function Choices({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return (
    <Appear from={14} style={{ alignSelf: "flex-end", maxWidth: "92%", marginBottom: space(3) }}>
      <View style={{ flexDirection: wrap ? "row" : "column", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "flex-end", gap: space(2) }}>
        {children}
      </View>
    </Appear>
  );
}

/** Sağda, giriş alanı gerektiren adımlar için kart. */
function InputCard({ children }: { children: ReactNode }) {
  return (
    <Appear from={14} style={{ alignSelf: "flex-end", width: "92%", marginBottom: space(3) }}>
      <View style={{ borderRadius: radius.lg, borderBottomRightRadius: 6, borderWidth: 1.5, borderColor: "rgba(255,138,51,0.4)", backgroundColor: "rgba(255,122,26,0.06)", padding: space(3) }}>
        {children}
      </View>
    </Appear>
  );
}

function NetInputs({
  p, values, onChange, placeholder,
}: { p: OnboardingProfile; values: Partial<Record<NetSection, string>>; onChange: (v: Partial<Record<NetSection, string>>) => void; placeholder: (k: NetSection) => string }) {
  const secs = netSections(p);
  return (
    <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
      {secs.map((k, i) => (
        <View key={k} style={{ flex: 1 }}>
          <Field
            label={`${k} · ${NET_MAX[k]} üzerinden`}
            value={values[k] ?? ""}
            onChangeText={(t) => onChange({ ...values, [k]: t })}
            placeholder={placeholder(k)}
            keyboardType="decimal-pad"
            autoFocus={i === 0}
          />
        </View>
      ))}
    </Row>
  );
}

function readNets(p: OnboardingProfile, values: Partial<Record<NetSection, string>>) {
  const filled = netSections(p)
    .map((k) => [k, parseNet(values[k] ?? "")] as const)
    .filter((e): e is readonly [NetSection, number] => e[1] !== null);
  const valid = filled.length > 0 && filled.every(([k, v]) => Number.isFinite(v) && v >= -NET_MAX[k] / 4 && v <= NET_MAX[k]);
  return { filled, valid };
}

export default function Tanisma() {
  const [step, setStep] = useState<Step>("track");
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "cita", text: QUESTIONS.track }]);
  const [p, setP] = useState<OnboardingProfile>({ track: "YKS", goal: "", level: "orta", weakSubjects: [], availability: [60, 60, 60, 60, 60, 180, 180] });
  const [text, setText] = useState("");
  const [nets, setNets] = useState<Partial<Record<NetSection, string>>>({});
  const [targets, setTargets] = useState<Partial<Record<NetSection, string>>>({});
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const question = (next: Step, np: OnboardingProfile) =>
    next === "goal" ? goalQuestion(np.track) : next === "net" ? netQuestion(np) : next === "target" ? targetQuestion(np) : QUESTIONS[next];

  const say = (me: string, next: Step | null, patch: Partial<OnboardingProfile> = {}, extra?: string) => {
    haptic("tap");
    const np = { ...p, ...patch };
    setP(np);
    const add: Msg[] = [{ from: "me", text: me }];
    if (extra) add.push({ from: "cita", text: extra });
    if (next) add.push({ from: "cita", text: question(next, np) });
    setMsgs((m) => [...m, ...add]);
    if (next) setStep(next);
    setText("");
    return np;
  };

  const pool = useMemo(() => [...new Set(subjectPool({ ...p, weakSubjects: [], weakTopics: [] }).map((w) => w.subject))], [p]);

  const ORDER: Step[] =
    p.track === "LGS"
      ? ["track", "goal", "level", "net", "target", "weak", "style", "availability"]
      : ["track", "field", "focus", "goal", "level", "net", "target", "weak", "style", "availability"];
  const progress = step === "custom" ? 0.95 : Math.max(0.04, ORDER.indexOf(step) / ORDER.length);

  // Sohbet bitti → eksik konu seçimi.
  const finish = async (profile: OnboardingProfile) => {
    setBusy(true);
    try {
      await saveDraft(profile, defaultStartDate());
      setTimeout(() => router.replace("/konular"), 700);
    } finally {
      setBusy(false);
    }
  };

  const options = (() => {
    switch (step) {
      case "track":
        return (
          <Choices wrap>
            <Choice label="YKS" onPress={() => say("YKS", "field", { track: "YKS" })} />
            <Choice label="LGS" onPress={() => say("LGS", "goal", { track: "LGS", field: null, focus: null })} />
          </Choices>
        );
      case "field":
        return (
          <Choices wrap>
            {(["SAY", "EA", "SÖZ", "DİL"] as YksField[]).map((f) => <Choice key={f} label={f} onPress={() => say(f, "focus", { field: f })} />)}
          </Choices>
        );
      case "focus":
        return (
          <Choices wrap>
            {(p.field === "DİL" ? (["YDT", "TYT"] as YksFocus[]) : (["TYT+AYT", "TYT", "AYT"] as YksFocus[])).map((f) => (
              <Choice key={f} label={f} onPress={() => say(f, "goal", { focus: f })} />
            ))}
          </Choices>
        );
      case "goal":
        return (
          <>
            <Choices wrap>
              {GOAL_EXAMPLES[p.track].map((g) => <Choice key={g} label={g} selected={text === g} onPress={() => setText(g)} />)}
            </Choices>
            <InputCard>
              <Field value={text} onChangeText={setText} placeholder={p.track === "LGS" ? "Hedef lisem…" : "Hedef sıralamam ya da bölümüm…"} maxLength={200} />
              <Row style={{ flexWrap: "nowrap" }}>
                <View style={{ flex: 1 }}>
                  <Button small title="Gönder" disabled={text.trim().length < 2} onPress={() => say(text.trim(), "level", { goal: text.trim() })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button small kind="ghost" title="Henüz yok" onPress={() => say("Henüz belirlemedim", "level", { goal: "" })} />
                </View>
              </Row>
            </InputCard>
          </>
        );
      case "level":
        return (
          <Choices wrap>
            {(["başlangıç", "orta", "iyi"] as Level[]).map((l) => (
              <Choice key={l} label={l[0].toLocaleUpperCase("tr-TR") + l.slice(1)} onPress={() => say(l[0].toLocaleUpperCase("tr-TR") + l.slice(1), "net", { level: l })} />
            ))}
          </Choices>
        );
      case "net": {
        const { filled, valid } = readNets(p, nets);
        return (
          <InputCard>
            <NetInputs p={p} values={nets} onChange={setNets} placeholder={(k) => (k === "AYT" ? "Örn. 38,75" : "Örn. 62,5")} />
            <Row style={{ flexWrap: "nowrap" }}>
              <View style={{ flex: 1 }}>
                <Button
                  small
                  title="Kaydet"
                  disabled={!valid}
                  onPress={() => {
                    const lastNets = Object.fromEntries(filled) as Partial<Record<NetSection, number>>;
                    say(filled.map(([k, v]) => `${k} ${fmtNet(v)}`).join(" · ") + " net", "target", { lastNets }, netFeedback({ ...p, lastNets }));
                  }}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Button small kind="ghost" title="Deneme bilgim yok" onPress={() => say("Deneme bilgim yok", "target", { lastNets: null }, "Sorun değil, ilk denemende birlikte bakarız.")} />
              </View>
            </Row>
          </InputCard>
        );
      }
      case "target": {
        const { filled, valid } = readNets(p, targets);
        return (
          <InputCard>
            <NetInputs p={p} values={targets} onChange={setTargets} placeholder={(k) => (k === "LGS" ? "Örn. 80" : k === "AYT" ? "Örn. 60" : "Örn. 100")} />
            <Row style={{ flexWrap: "nowrap" }}>
              <View style={{ flex: 1 }}>
                <Button
                  small
                  title="Kaydet"
                  disabled={!valid}
                  onPress={() => {
                    const targetNets = Object.fromEntries(filled) as Partial<Record<NetSection, number>>;
                    say("Hedef: " + filled.map(([k, v]) => `${k} ${fmtNet(v)}`).join(" · ") + " net", "weak", { targetNets }, targetFeedback({ ...p, targetNets }));
                  }}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Button small kind="ghost" title="Henüz bilmiyorum" onPress={() => say("Hedef netimi bilmiyorum", "weak", { targetNets: null })} />
              </View>
            </Row>
          </InputCard>
        );
      }
      case "weak":
        return (
          <>
            <Choices wrap>
              {pool.map((s) => (
                <Choice
                  key={s}
                  label={s}
                  badge={p.weakSubjects.includes(s) ? p.weakSubjects.indexOf(s) + 1 : undefined}
                  selected={p.weakSubjects.includes(s)}
                  onPress={() => setP({ ...p, weakSubjects: p.weakSubjects.includes(s) ? p.weakSubjects.filter((x) => x !== s) : [...p.weakSubjects, s] })}
                />
              ))}
            </Choices>
            <View style={{ alignSelf: "flex-end", width: "60%", marginBottom: space(3) }}>
              <Button
                small
                title={p.weakSubjects.length ? "Devam" : "Belirgin bir zorluk yok"}
                onPress={() => say(p.weakSubjects.length ? p.weakSubjects.join(", ") : "Belirgin bir zorluk yok", "style")}
              />
            </View>
          </>
        );
      case "style":
        return (
          <Choices>
            {([["soru", "Soru çözüm odaklı"], ["konu", "Konu çalışma odaklı"]] as [StudyStyle, string][]).map(([v, l]) => (
              <Choice key={v} label={l} onPress={() => say(l, "availability", { studyStyle: v }, v === "soru" ? "Süper, bloklarının çoğu soru çözümü olacak." : "Tamam, önce konuyu sağlamlaştırıp sonra soruya geçeceğiz.")} />
            ))}
          </Choices>
        );
      case "availability":
        return (
          <Choices>
            {PRESETS.map((pr) => (
              <Choice key={pr.label} label={pr.label} onPress={() => !busy && finish(say(pr.label, null, { availability: pr.value }, "Harika. Şimdi eksik konularını seçelim, programı onlara göre kuracağım."))} />
            ))}
            <Choice label="Kendim ayarlayacağım" onPress={() => say("Kendim ayarlayacağım", "custom")} />
          </Choices>
        );
      case "custom":
        return (
          <InputCard>
            {WEEKDAY_NAMES.map((d, i) => (
              <Row key={d} style={{ justifyContent: "space-between", marginBottom: 4, flexWrap: "nowrap" }}>
                <Text style={[type.body, { flex: 1 }]}>{d}</Text>
                <Row style={{ flexWrap: "nowrap" }}>
                  <Chip label="−30" onPress={() => setP({ ...p, availability: p.availability.map((m, j) => (j === i ? Math.max(0, m - 30) : m)) })} />
                  <Text style={[type.h3, { width: 70, textAlign: "center" }]}>{p.availability[i] ? `${p.availability[i]} dk` : "Dinlen"}</Text>
                  <Chip label="+30" onPress={() => setP({ ...p, availability: p.availability.map((m, j) => (j === i ? Math.min(600, m + 30) : m)) })} />
                </Row>
              </Row>
            ))}
            <Button
              title="Devam"
              loading={busy}
              disabled={p.availability.every((m) => m === 0)}
              onPress={() => finish(say("Hazır", null, {}, "Harika. Şimdi eksik konularını seçelim, programı onlara göre kuracağım."))}
            />
          </InputCard>
        );
    }
  })();

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <View style={{ paddingHorizontal: space(4), paddingTop: space(3) }}>
        <Row style={{ flexWrap: "nowrap", marginBottom: space(1) }}>
          <Text style={[type.label, { flex: 1 }]}>Seni tanıyorum</Text>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.bold, fontSize: 12 }}>%{Math.round(progress * 100)}</Text>
        </Row>
        <ProgressBar value={progress} height={8} />
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: space(4), paddingBottom: space(10) }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {msgs.map((m, i) =>
          m.from === "cita" ? (
            <CitaBubble key={i} mascotSize={34} delay={i === 0 ? 150 : 380} showMascot={msgs[i + 1]?.from !== "cita"}>
              <Text style={type.body}>{m.text}</Text>
            </CitaBubble>
          ) : (
            <UserBubble key={i} text={m.text} />
          )
        )}
        {msgs[msgs.length - 1]?.from === "cita" ? <View key={step}>{options}</View> : null}
      </ScrollView>
    </View>
  );
}

