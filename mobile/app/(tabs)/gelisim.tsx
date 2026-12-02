import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { addDays, BADGES, computeStreak, ERROR_TYPES, istanbulDate, type BadgeKey, type NetSeries, type Pattern } from "@cita/core";
import { Button, Card, ProgressBar, Row } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { Pop } from "@/components/motion";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { thisWeek, useWeek } from "@/lib/data";
import { colors, fonts, glow, radius, space, type } from "@/lib/theme";

type Mistake = { id: string; subject: string; topic: string | null; error_type: keyof typeof ERROR_TYPES | null; error_type_confirmed: boolean; next_review_date: string | null };

function Bar({ ratio, delay }: { ratio: number; delay: number }) {
  const h = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(delay), Animated.spring(h, { toValue: ratio, friction: 6, tension: 60, useNativeDriver: false })]).start();
  }, [h, ratio, delay]);
  return (
    <Animated.View style={{ width: "62%", height: h.interpolate({ inputRange: [0, 1], outputRange: [4, 70] }), borderRadius: 6, overflow: "hidden" }}>
      <LinearGradient colors={["#FFB547", "#FF7A1A", "#8B6CFF"]} style={{ flex: 1 }} />
    </Animated.View>
  );
}

function Bars({ s }: { s: NetSeries }) {
  const max = Math.max(1, ...s.points.map((p) => p.net));
  return (
    <Card>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={type.h3}>{s.key}</Text>
        {s.delta !== null ? (
          <View style={{ backgroundColor: s.delta >= 0 ? "rgba(60,214,143,0.15)" : "rgba(255,90,106,0.15)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ color: s.delta >= 0 ? colors.success : colors.danger, fontFamily: fonts.bold, fontSize: 13 }}>{s.delta >= 0 ? "▲ +" : "▼ "}{s.delta} net</Text>
          </View>
        ) : (
          <Text style={type.small}>Karşılaştırma için 2. deneme gerekli</Text>
        )}
      </Row>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 90, marginTop: space(2) }}>
        {s.points.slice(-8).map((p, i) => (
          <View key={p.examId} style={{ flex: 1, alignItems: "center", gap: 3 }}>
            <Text style={{ color: colors.text, fontSize: 10, fontFamily: fonts.semibold }}>{p.net}</Text>
            <Bar ratio={Math.max(0, p.net) / max} delay={i * 70} />
            <Text style={{ color: colors.muted, fontSize: 9 }}>{p.date.slice(5)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

export default function Gelisim() {
  const { tier } = useAuth();
  const week = useWeek(thisWeek());
  const reloadWeek = week.reload;
  const [series, setSeries] = useState<NetSeries[]>([]);
  const [badges, setBadges] = useState<BadgeKey[]>([]);
  const [streak, setStreak] = useState({ current: 0, best: 0 });
  const [notebook, setNotebook] = useState<{ mistakes: Mistake[]; patterns: Pattern[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const today = istanbulDate();
    const [ex, b, items] = await Promise.all([
      api<{ series: NetSeries[] }>("/api/cita/exams").catch(() => ({ series: [] as NetSeries[] })),
      supabase.rpc("cita_refresh_badges"),
      supabase.from("study_plan_items").select("plan_date, completed").gte("plan_date", addDays(today, -60)).lte("plan_date", today),
    ]);
    setSeries(ex.series);
    setBadges(((b.data ?? []) as { badge_key: BadgeKey }[]).map((x) => x.badge_key));
    const byDay = new Map<string, { date: string; planned: number; completed: number }>();
    for (const r of (items.data ?? []) as { plan_date: string; completed: boolean }[]) {
      const d = byDay.get(r.plan_date) ?? { date: r.plan_date, planned: 0, completed: 0 };
      d.planned += 1;
      if (r.completed) d.completed += 1;
      byDay.set(r.plan_date, d);
    }
    setStreak(computeStreak([...byDay.values()], today));
    if (tier !== "free") setNotebook(await api<{ mistakes: Mistake[]; patterns: Pattern[] }>("/api/cita/notebook").catch(() => null));
    setLoading(false);
  }, [tier]);

  useFocusEffect(
    useCallback(() => {
      void load();
      void reloadWeek();
    }, [load, reloadWeek])
  );

  const pct = week.target ? Math.min(100, Math.round((week.minutes / week.target) * 100)) : 0;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}>
      <Row style={{ flexWrap: "nowrap", alignItems: "stretch" }}>
        <Card accent={streak.current > 0} style={{ flex: 1 }}>
          <Text style={type.label}>Seri</Text>
          <Row style={{ flexWrap: "nowrap", gap: 6, marginTop: 4 }}>
            <Pop><Text style={{ fontSize: 28 }}>🔥</Text></Pop>
            <Text style={[type.h1, { color: colors.orangeSoft }]}>{streak.current}</Text>
            <Text style={[type.small, { color: colors.text, fontFamily: fonts.semibold }]}>gün</Text>
          </Row>
          <Text style={[type.small, { marginTop: 4 }]}>En iyi: {streak.best} · dinlenme günleri seriyi bozmaz</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={type.label}>Haftalık hedef</Text>
          <Text style={[type.h1, { marginTop: 4 }]}>%{pct}</Text>
          <View style={{ marginVertical: space(2) }}>
            <ProgressBar value={pct / 100} color="ai" height={8} />
          </View>
          <Text style={type.small}>{week.minutes}/{week.target ?? "—"} dk</Text>
        </Card>
      </Row>

      <Text style={[type.h2, { marginTop: space(2) }]}>Rozetler</Text>
      <Row>
        {(Object.keys(BADGES) as BadgeKey[]).map((k, i) => (
          <Pop key={k} delay={i * 70}>
          <View style={{ alignItems: "center", width: 100, opacity: badges.includes(k) ? 1 : 0.4 }}>
            <View style={[{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: badges.includes(k) ? colors.orangeSoft : colors.line, backgroundColor: "rgba(10,18,36,0.6)", marginBottom: 6 }, badges.includes(k) && glow(colors.orange, 12, 0.5, 0)]}>
              <Mascot size={52} pose={badges.includes(k) ? "kutluyor" : "hazir"} />
            </View>
            <Text style={[type.small, { textAlign: "center", color: colors.text, fontFamily: fonts.semibold }]}>{BADGES[k].title}</Text>
            <Text style={[type.small, { textAlign: "center", fontSize: 11 }]}>{BADGES[k].description}</Text>
          </View>
          </Pop>
        ))}
      </Row>

      <Row style={{ justifyContent: "space-between", marginTop: space(4) }}>
        <Text style={type.h2}>Denemeler</Text>
        <Button small title="+ Deneme ekle" onPress={() => router.push("/deneme")} />
      </Row>
      {series.length === 0 ? (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
          <Mascot size={84} pose="dusunuyorTam" />
          <Text style={[type.body, { flex: 1 }]}>İlk denemeni ekle; netlerini yalnızca aynı deneme türüyle karşılaştırırım.</Text>
        </Card>
      ) : null}
      {series.map((s) => <Bars key={s.key} s={s} />)}

      <Text style={[type.h2, { marginTop: space(4) }]}>Yanlış defteri ve tekrar</Text>
      {tier === "free" ? (
        <Card>
          <Text style={type.body}>Yanlış defteri, tekrarlayan hata analizi ve kişisel tekrar Çita+ ile açılır.</Text>
          <Button small title="Çita+'yı incele" onPress={() => router.push("/plus")} />
        </Card>
      ) : (
        <View>
          {notebook?.patterns.length ? (
            notebook.patterns.map((p) => (
              <Card key={p.label} accent>
                <Text style={type.h3}>Tekrarlayan hata</Text>
                <Text style={type.body}>{p.label}</Text>
                <Text style={type.small}>Dayanak: {p.evidenceIds.length} doğrulanmış kayıt</Text>
              </Card>
            ))
          ) : (
            <Card><Text style={type.small}>Örüntü için aynı hata türünde en az 3 doğrulanmış kayıt gerekiyor. Uydurma bulgu göstermiyorum.</Text></Card>
          )}
          {(notebook?.mistakes ?? []).map((m) => (
            <Pressable key={m.id} onPress={() => router.push({ pathname: "/tekrar/[id]", params: { id: m.id } })}>
              <Card>
                <Text style={type.h3}>{m.subject}{m.topic ? ` · ${m.topic}` : ""}</Text>
                <Text style={type.small}>
                  {m.error_type ? `${ERROR_TYPES[m.error_type]}${m.error_type_confirmed ? "" : " (doğrulanmadı)"}` : "Hata türü belirtilmedi"}
                  {m.next_review_date ? ` · sonraki tekrar ${m.next_review_date}` : ""}
                </Text>
                <Text style={{ color: colors.orangeSoft, fontWeight: "700", marginTop: 4 }}>Kişisel tekrar başlat ›</Text>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
