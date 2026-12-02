/**
 * Ana sayfa: selamlama, 'Çita'ya sor' girişi, bugünün görevleri + yarının önizlemesi,
 * paket tanıtımı ve ders ders net analizi (veri yoksa örnek önizleme).
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { Animated, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addDays, istanbulDate, subjectNetBreakdown, weekdayName, type StoredExam, type SubjectNet } from "@cita/core";
import { AnimatedCount, Celebration, type CelebrationInfo } from "@/components/Celebration";
import { LiveMascot } from "@/components/LiveMascot";
import { Mascot, MascotAvatar } from "@/components/Mascot";
import { Appear, haptic, ND, usePress } from "@/components/motion";
import { Button, Card, CheckBox, ProgressBar, Row } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { thisWeek, toggleTask, useWeek, type PlanItem } from "@/lib/data";
import { usePhotoAsk } from "@/lib/photoAsk";
import { supabase } from "@/lib/supabase";
import { colors, fonts, glow, gradients, radius, space, type } from "@/lib/theme";

const SAMPLE: Record<"YKS" | "LGS", SubjectNet[]> = {
  YKS: [
    { subject: "Türkçe", net: 28.5, questions: 40, prevNet: 25 },
    { subject: "Matematik", net: 21.25, questions: 40, prevNet: 23 },
    { subject: "Fen Bilimleri", net: 11, questions: 20, prevNet: 8.5 },
    { subject: "Sosyal Bilimler", net: 14.75, questions: 20, prevNet: 14.75 },
  ],
  LGS: [
    { subject: "Türkçe", net: 16.67, questions: 20, prevNet: 15 },
    { subject: "Matematik", net: 12, questions: 20, prevNet: 13.33 },
    { subject: "Fen Bilimleri", net: 15.33, questions: 20, prevNet: 12.67 },
    { subject: "T.C. İnkılap Tarihi", net: 9, questions: 10, prevNet: 8 },
  ],
};

const fmt = (n: number) => (Math.round(n * 100) / 100).toString().replace(".", ",");

function AskButton({ remaining, limit, total }: { remaining: number | null; limit: number | null; total?: boolean }) {
  const { pressed, onPressIn, onPressOut } = usePress("tap");
  const shine = useRef(new Animated.Value(0)).current;
  useFocusEffect(
    useCallback(() => {
      const loop = Animated.loop(Animated.sequence([Animated.delay(1800), Animated.timing(shine, { toValue: 1, duration: 900, useNativeDriver: ND }), Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: ND })]));
      loop.start();
      return () => loop.stop();
    }, [shine])
  );
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] });
  return (
    <Pressable
      onPress={() => {
        haptic("select");
        router.push("/soru");
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel="Çita'ya anlamadığın soruyu sor"
    >
      <Animated.View style={[{ transform: [{ scale }], borderRadius: radius.lg, marginBottom: space(3) }, glow(colors.orange, 18, 0.45, 8)]}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: space(4), flexDirection: "row", alignItems: "center", gap: space(3), overflow: "hidden" }}>
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", top: -20, bottom: -20, width: 60, backgroundColor: "rgba(255,255,255,0.22)", transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-80, 420] }) }, { rotate: "18deg" }] }}
          />
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            <Mascot size={58} pose="dusunuyor" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.orangeInk, fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22 }}>Çita'ya anlamadığın soruyu sor</Text>
            <Text style={{ color: "rgba(43,19,0,0.72)", fontSize: 13, marginTop: 2 }}>
              Fotoğrafını çek, ipucu ve çözüm gelsin{remaining !== null && limit ? (total ? ` · ${remaining}/${limit} ücretsiz hak` : ` · bugün ${remaining}/${limit} hak`) : ""}
            </Text>
          </View>
          <Text style={{ color: colors.orangeInk, fontFamily: fonts.extrabold, fontSize: 22 }}>→</Text>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

function NetRow({ s, i }: { s: SubjectNet; i: number }) {
  const ratio = s.questions ? Math.max(0, s.net) / s.questions : 0;
  const delta = s.prevNet === null ? null : Math.round((s.net - s.prevNet) * 100) / 100;
  return (
    <Appear delay={i * 60} from={8}>
      <View style={{ paddingVertical: space(2) }}>
        <Row style={{ flexWrap: "nowrap", marginBottom: space(1.5) }}>
          <Text style={[type.body, { flex: 1, fontFamily: fonts.semibold, fontSize: 14 }]} numberOfLines={1}>{s.subject}</Text>
          {delta !== null && delta !== 0 ? (
            <Text style={{ color: delta > 0 ? colors.success : colors.danger, fontFamily: fonts.bold, fontSize: 12 }}>{delta > 0 ? "▲ +" : "▼ "}{fmt(delta)}</Text>
          ) : null}
          <Text style={{ color: colors.text, fontFamily: fonts.bold, fontSize: 14, minWidth: 74, textAlign: "right" }}>
            {fmt(s.net)}<Text style={{ color: colors.muted, fontSize: 12, fontFamily: fonts.regular }}> / {s.questions}</Text>
          </Text>
        </Row>
        <ProgressBar value={ratio} color={ratio >= 0.6 ? "success" : ratio >= 0.35 ? "orange" : "ai"} height={8} />
      </View>
    </Appear>
  );
}

function NetAnalysis({ exams, track }: { exams: StoredExam[] | null; track: "YKS" | "LGS" }) {
  const real = useMemo(() => (exams ? subjectNetBreakdown(exams, track === "LGS" ? ["LGS"] : ["TYT", "AYT"]) : null), [exams, track]);
  const sample = !real;
  const subjects = real?.subjects ?? SAMPLE[track];
  const total = subjects.reduce((s, x) => s + x.net, 0);
  return (
    <Card>
      <Row style={{ flexWrap: "nowrap", marginBottom: space(1) }}>
        <View style={{ flex: 1 }}>
          <Text style={type.label}>Ders ders net analizi</Text>
          <Text style={[type.small, { marginTop: 2 }]}>
            {real ? `Son deneme: ${real.examType} · ${new Date(real.examDate).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}` : "Deneme girdikçe burası senin netlerinle dolar"}
          </Text>
        </View>
        {sample ? (
          <View style={{ backgroundColor: "rgba(139,108,255,0.18)", borderColor: "rgba(139,108,255,0.5)", borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: colors.violet, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.8 }}>ÖRNEK</Text>
          </View>
        ) : (
          <View style={{ alignItems: "flex-end" }}>
            <AnimatedCount value={Math.round(total * 100) / 100} style={[type.h2, { color: colors.orangeSoft }]} />
            <Text style={[type.small, { fontSize: 11 }]}>toplam net</Text>
          </View>
        )}
      </Row>
      <View style={sample ? { opacity: 0.45 } : null}>
        {subjects.map((s, i) => <NetRow key={s.subject} s={s} i={i} />)}
      </View>
      {sample ? (
        <View style={{ marginTop: space(2), flexDirection: "row", alignItems: "center", gap: space(3) }}>
          <Mascot size={64} pose="gosteriyor" />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontSize: 14 }]}>İlk denemeni ekle; hangi derste kaç net yaptığını ve nerede ilerlediğini burada gör.</Text>
            <Button small title="+ Deneme ekle" onPress={() => router.push("/deneme")} />
          </View>
        </View>
      ) : (
        <Pressable onPress={() => router.push("/gelisim")} hitSlop={8}>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, marginTop: space(2) }}>Tüm gelişimini gör →</Text>
        </Pressable>
      )}
    </Card>
  );
}

function TryPlans({ tier }: { tier: string }) {
  const { pressed, onPressIn, onPressOut } = usePress("tap");
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] });
  if (tier === "bire_bir") return null;
  const onlyBireBir = tier === "plus";
  return (
    <Pressable onPress={() => router.push("/uyelik")} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button">
      <Animated.View style={[{ transform: [{ scale }], borderRadius: radius.lg, padding: 1.5, marginBottom: space(3) }, glow(colors.violet, 16, 0.3, 6)]}>
        <LinearGradient colors={[colors.orangeHi, colors.violet, colors.cyan]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 1.5 }}>
          <LinearGradient colors={["#24285A", "#141C3E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg - 1.5, padding: space(4), flexDirection: "row", alignItems: "center", gap: space(3) }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.cyan, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1 }}>✦ PAKETLER</Text>
              <Text style={[type.h3, { fontSize: 17, marginTop: 4 }]}>{onlyBireBir ? "Çita Bire Bir'i deneyin" : "Çita+ ve Çita Bire Bir'i deneyin"}</Text>
              <Text style={[type.small, { marginTop: 4 }]}>
                {onlyBireBir ? "20'den fazla koç havuzumuzdan sana uygun koçla eşleş." : "Her hafta yeni program, günde 30 Çita mesajı, 10 soru çözümü ve sana özel koç."}
              </Text>
              <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 13, marginTop: space(2) }}>Farkları gör →</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
              {!onlyBireBir ? <Mascot size={58} pose="fikir" /> : null}
              <Mascot size={onlyBireBir ? 84 : 68} pose="gururlu" style={{ marginLeft: onlyBireBir ? 0 : -18 }} />
            </View>
          </LinearGradient>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

function TaskLine({ item, done, onToggle, muted }: { item: PlanItem; done: boolean; onToggle?: () => void; muted?: boolean }) {
  return (
    <Pressable onPress={onToggle} disabled={!onToggle} accessibilityRole={onToggle ? "checkbox" : undefined} accessibilityState={onToggle ? { checked: done } : undefined}>
      <Row style={{ flexWrap: "nowrap", paddingVertical: space(1.5) }}>
        {onToggle ? <CheckBox checked={done} size={22} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.muted, marginHorizontal: 8 }} />}
        <Text style={[type.body, { flex: 1, fontSize: 14 }, (done || muted) && { color: colors.muted }, done && { textDecorationLine: "line-through" }]} numberOfLines={2}>{item.title}</Text>
        {item.planned_minutes ? <Text style={{ color: muted ? colors.muted : colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 13 }}>{item.planned_minutes} dk</Text> : null}
      </Row>
    </Pressable>
  );
}

export default function Anasayfa() {
  const { profile, tier } = useAuth();
  const insets = useSafeAreaInsets();
  const week = useWeek(thisWeek());
  const { quota, remaining, loadQuota } = usePhotoAsk();
  const [exams, setExams] = useState<StoredExam[] | null>(null);
  const [tomorrowExtra, setTomorrowExtra] = useState<PlanItem[] | null>(null);
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const [party, setParty] = useState<CelebrationInfo | null>(null);
  const partyId = useRef(0);
  const closeParty = useCallback(() => setParty(null), []);

  const today = istanbulDate();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(thisWeek(), 6);
  const reloadWeek = week.reload;

  const load = useCallback(async () => {
    void loadQuota();
    void reloadWeek();
    const ex = await api<{ exams: StoredExam[] }>("/api/cita/exams").catch(() => ({ exams: [] as StoredExam[] }));
    setExams(ex.exams);
    if (tomorrow > weekEnd) {
      const { data } = await supabase
        .from("study_plan_items")
        .select("id, plan_date, title, planned_minutes, completed, actual_minutes, kind, sort_order, subject_id")
        .eq("plan_date", tomorrow)
        .order("sort_order");
      setTomorrowExtra((data as PlanItem[]) ?? []);
    } else setTomorrowExtra(null);
  }, [loadQuota, reloadWeek, tomorrow, weekEnd]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const isDone = (i: PlanItem) => optimistic[i.id] ?? i.completed;
  const todays = week.items.filter((i) => i.plan_date === today);
  const tomorrows = tomorrowExtra ?? week.items.filter((i) => i.plan_date === tomorrow);
  const doneToday = todays.filter(isDone).length;
  const first = profile?.full_name?.split(" ")[0];

  const toggle = (item: PlanItem) => {
    const next = !isDone(item);
    setOptimistic((o) => ({ ...o, [item.id]: next }));
    if (next) {
      const doneAfter = todays.filter((i) => i.id === item.id || isDone(i)).length;
      setParty({ id: ++partyId.current, title: item.title, minutes: null, dayDone: doneAfter === todays.length, done: doneAfter, total: todays.length });
    } else haptic("tap");
    void toggleTask(item)
      .then(() => reloadWeek())
      .catch(() => undefined)
      .finally(() =>
        setOptimistic((o) => {
          const { [item.id]: _, ...rest } = o;
          return rest;
        })
      );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: "transparent" }}
        contentContainerStyle={{ padding: space(4), paddingTop: insets.top + space(4), paddingBottom: space(10) }}
        refreshControl={<RefreshControl refreshing={week.loading && exams !== null} onRefresh={load} tintColor={colors.orange} />}
        showsVerticalScrollIndicator={false}
      >
        <Appear>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
            <LiveMascot size={64} pose={todays.length && doneToday === todays.length ? "kutluyor" : "hazir"} />
            <View style={{ flex: 1 }}>
              <Text style={type.h2}>Selam{first ? ` ${first}` : ""}! 👋</Text>
              <Text style={[type.small, { marginTop: 2 }]}>
                {todays.length
                  ? doneToday === todays.length
                    ? "Bugünün tüm görevleri bitti, harikasın!"
                    : `Bugün ${todays.length - doneToday} görev kaldı · ${weekdayName(today)}`
                  : `${weekdayName(today)} · bugün planlı görevin yok`}
              </Text>
              {todays.length ? (
                <View style={{ marginTop: space(2) }}>
                  <ProgressBar value={doneToday / todays.length} color="success" height={8} />
                </View>
              ) : null}
            </View>
          </Card>
        </Appear>

        <Appear delay={70}>
          <AskButton remaining={remaining} limit={quota?.limit ?? null} total={quota?.period === "total"} />
        </Appear>

        <Appear delay={140}>
          <Card>
            <Row style={{ flexWrap: "nowrap", marginBottom: space(1) }}>
              <Text style={[type.label, { flex: 1 }]}>Bugün · {weekdayName(today)}</Text>
              {todays.length ? (
                <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
                  <AnimatedCount value={doneToday} style={[type.h3, { color: colors.success }]} suffix={` / ${todays.length}`} />
                </View>
              ) : null}
            </Row>
            {todays.length ? (
              todays.map((t) => <TaskLine key={t.id} item={t} done={isDone(t)} onToggle={() => toggle(t)} />)
            ) : (
              <Text style={[type.body, { color: colors.muted, fontSize: 14, marginVertical: space(1) }]}>🌙 Bugün dinlenme günü. Yarına enerji topla.</Text>
            )}
            <Pressable onPress={() => router.push("/program")} hitSlop={8}>
              <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, marginTop: space(2) }}>Programın tamamı →</Text>
            </Pressable>
          </Card>
        </Appear>

        <Appear delay={200}>
          <Card style={{ opacity: 0.92 }}>
            <Row style={{ flexWrap: "nowrap", marginBottom: space(1) }}>
              <MascotAvatar size={26} pose="planliyor" />
              <Text style={[type.label, { flex: 1 }]}>Yarın · {weekdayName(tomorrow)}</Text>
              {tomorrows.length ? (
                <Text style={type.small}>{tomorrows.reduce((s, t) => s + (t.planned_minutes ?? 0), 0)} dk</Text>
              ) : null}
            </Row>
            {tomorrows.length ? (
              <>
                {tomorrows.slice(0, 3).map((t) => <TaskLine key={t.id} item={t} done={false} muted />)}
                {tomorrows.length > 3 ? <Text style={[type.small, { marginTop: 2 }]}>+{tomorrows.length - 3} görev daha</Text> : null}
              </>
            ) : (
              <Text style={[type.small, { marginVertical: space(1) }]}>{tomorrowExtra === null && week.loading ? "…" : "Yarın için planlı görev yok."}</Text>
            )}
          </Card>
        </Appear>

        <Appear delay={240}>
          <Row style={{ flexWrap: "nowrap", marginBottom: space(3) }}>
            {([["📚", "Kaynak önerileri", "/kaynaklar"], ["🗓️", "Sınava kadar planın", "/donem"]] as const).map(([icon, label, href]) => (
              <Pressable key={href} onPress={() => router.push(href)} style={{ flex: 1 }} accessibilityRole="button">
                <Card style={{ marginBottom: 0, paddingVertical: space(3), alignItems: "center", gap: 4 }}>
                  <Text style={{ fontSize: 22 }}>{icon}</Text>
                  <Text style={[type.small, { color: colors.text, fontFamily: fonts.semibold, textAlign: "center" }]}>{label}</Text>
                </Card>
              </Pressable>
            ))}
          </Row>
        </Appear>

        <Appear delay={260}>
          <TryPlans tier={tier} />
        </Appear>

        <Appear delay={320}>
          <NetAnalysis exams={exams} track={profile?.track === "LGS" ? "LGS" : "YKS"} />
        </Appear>
      </ScrollView>
      <Celebration info={party} onClose={closeParty} />
    </View>
  );
}
