/**
 * Sınava kadar dönem planı: fazlar (konu → tekrar → deneme kampı) ve hafta hafta
 * konular. Çita+ ve Bire Bir tüm haftaları görür; ücretsiz pakette yalnızca ilk
 * hafta açıktır, gerisi kilitli önizleme.
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { PHASE_LABEL, istanbulDate, weekdayName, type Phase, type SeasonPlan, type SeasonWeek } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Appear } from "@/components/motion";
import { Button, Card, ErrorText, Loading, Row } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { loadSeason } from "@/lib/data";
import { colors, fonts, radius, space, type } from "@/lib/theme";

const PHASE_COLOR: Record<Phase, string> = { konu: colors.cyan, tekrar: colors.violet, deneme: colors.orange };
const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
const hours = (m: number) => `${Math.round(m / 6) / 10}`.replace(".", ",");

function Timeline({ season }: { season: SeasonPlan }) {
  const total = season.weeks.length;
  return (
    <Card>
      <Text style={type.label}>Dönem fazları</Text>
      <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", marginTop: space(2), gap: 2 }}>
        {season.phases.map((ph) => (
          <View key={ph.phase + ph.startDate} style={{ flex: ph.weeks / total, backgroundColor: PHASE_COLOR[ph.phase] }} />
        ))}
      </View>
      {season.phases.map((ph) => (
        <Row key={ph.phase + ph.startDate} style={{ flexWrap: "nowrap", marginTop: space(2) }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: PHASE_COLOR[ph.phase] }} />
          <Text style={[type.body, { flex: 1, fontFamily: fonts.semibold, fontSize: 14 }]}>{PHASE_LABEL[ph.phase]}</Text>
          <Text style={type.small}>
            {fmt(ph.startDate)} – {fmt(ph.endDate)} · {ph.weeks} hafta
          </Text>
        </Row>
      ))}
    </Card>
  );
}

function WeekRow({ w, locked, open, onPress }: { w: SeasonWeek; locked: boolean; open: boolean; onPress: () => void }) {
  const days = [...new Set(w.tasks.map((t) => t.date))];
  return (
    <Pressable onPress={locked ? () => router.push("/uyelik") : onPress} accessibilityRole="button">
      <Card style={{ marginBottom: space(2), opacity: locked ? 0.45 : 1 }}>
        <Row style={{ flexWrap: "nowrap" }}>
          <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: PHASE_COLOR[w.phase] }} />
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>
              {w.index + 1}. hafta <Text style={[type.small, { fontSize: 13 }]}>· {fmt(w.startDate)} – {fmt(w.endDate)}</Text>
            </Text>
            <Text style={[type.small, { marginTop: 2, color: PHASE_COLOR[w.phase] }]}>
              {PHASE_LABEL[w.phase]} · {hours(w.totalMinutes)} saat · {w.tasks.length} görev
            </Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 16 }}>{locked ? "🔒" : open ? "▴" : "▾"}</Text>
        </Row>
        {!locked && w.newTopics.length ? (
          <Text style={[type.small, { marginTop: space(2), color: colors.text }]} numberOfLines={open ? undefined : 2}>
            Yeni konular: {w.newTopics.join(", ")}
          </Text>
        ) : null}
        {!locked && open ? (
          <View style={{ marginTop: space(2) }}>
            {days.map((d) => (
              <View key={d} style={{ marginTop: space(2) }}>
                <Text style={[type.label, { marginBottom: 2 }]}>{weekdayName(d)} · {fmt(d)}</Text>
                {w.tasks.filter((t) => t.date === d).map((t) => (
                  <Row key={t.key} style={{ flexWrap: "nowrap", paddingVertical: 3 }}>
                    <Text style={[type.body, { flex: 1, fontSize: 13.5 }]}>{t.title}</Text>
                    <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>{t.minutes} dk</Text>
                  </Row>
                ))}
              </View>
            ))}
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

export default function Donem() {
  const { tier } = useAuth();
  const [season, setSeason] = useState<SeasonPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => {
    loadSeason().then(setSeason, (e: unknown) => setError(e instanceof Error ? e.message : "Plan hazırlanamadı."));
  }, []);

  const daysLeft = useMemo(() => {
    if (!season) return 0;
    return Math.max(0, Math.round((Date.parse(`${season.examDate}T12:00:00Z`) - Date.parse(`${istanbulDate()}T12:00:00Z`)) / 86_400_000));
  }, [season]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!season) return <Loading />;
  const free = tier === "free";
  const topicCount = season.weeks.reduce((s, w) => s + w.newTopics.length, 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} showsVerticalScrollIndicator={false}>
      <Appear>
        <Row style={{ flexWrap: "nowrap", marginBottom: space(3) }}>
          <Mascot size={84} pose="planliyor" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.orangeSoft, fontFamily: fonts.extrabold, fontSize: 34 }}>{daysLeft} gün</Text>
            <Text style={type.small}>
              Sınav: {new Date(`${season.examDate}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })} · {season.weeks.length} haftalık plan · {topicCount} eksik konu
            </Text>
          </View>
        </Row>
      </Appear>
      <Appear delay={80}>
        <Timeline season={season} />
      </Appear>
      {free ? (
        <Appear delay={140}>
          <Card accent style={{ alignItems: "center", gap: space(2) }}>
            <Text style={[type.h3, { textAlign: "center" }]}>Tüm dönem Çita+'ta</Text>
            <Text style={[type.small, { textAlign: "center" }]}>
              Ücretsiz pakette ilk haftan açık. Çita+ ile sınava kadar her haftanın konularını ve programını gör, haftalar otomatik hazırlansın.
            </Text>
            <Button title="Çita+'ya geç" onPress={() => router.push("/uyelik")} />
          </Card>
        </Appear>
      ) : null}
      <Text style={[type.label, { marginTop: space(2), marginBottom: space(2) }]}>Hafta hafta</Text>
      {season.weeks.map((w) => (
        <WeekRow key={w.index} w={w} locked={free && w.index > 0} open={open === w.index} onPress={() => setOpen(open === w.index ? null : w.index)} />
      ))}
    </ScrollView>
  );
}
