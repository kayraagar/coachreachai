/**
 * Tanışma bitince araya giren kutlama ekranı: 'İlk haftan hazır!'
 * Özet rakamları sayarak gelir, konfeti patlar; buton programa geçirir.
 */
import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { PHASE_LABEL, planSummary, weakerSection } from "@cita/core";
import { Confetti } from "@/components/Confetti";
import { LiveMascot } from "@/components/LiveMascot";
import { Appear, haptic, Pop } from "@/components/motion";
import { Button, Card, Loading } from "@/components/ui";
import { draftPlan, draftSeason, loadDraft, type Draft } from "@/lib/draft";
import { colors, fonts, space, type } from "@/lib/theme";

/** 0'dan hedefe sayan rakam. */
function CountUp({ to, delay = 0, decimals = 0 }: { to: number; delay?: number; decimals?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf: ReturnType<typeof setTimeout>;
    const start = Date.now() + delay;
    const tick = () => {
      const k = Math.min(1, Math.max(0, (Date.now() - start) / 900));
      setV(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = setTimeout(tick, 16);
    };
    raf = setTimeout(tick, delay);
    return () => clearTimeout(raf);
  }, [to, delay]);
  const d = Number.isInteger(to) ? 0 : decimals;
  return <>{v.toFixed(d).replace(".", ",")}</>;
}

function Stat({ value, decimals, label, delay }: { value: number; decimals?: number; label: string; delay: number }) {
  return (
    <Pop delay={delay} style={{ flex: 1 }}>
      <Card style={{ alignItems: "center", paddingVertical: space(3), marginBottom: 0 }}>
        <Text style={[type.h1, { fontSize: 30, color: colors.orangeSoft }]}>
          <CountUp to={value} delay={delay} decimals={decimals} />
        </Text>
        <Text style={[type.small, { textAlign: "center" }]}>{label}</Text>
      </Card>
    </Pop>
  );
}

export default function Hazir() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [fire, setFire] = useState(0);

  useEffect(() => {
    loadDraft().then((d) => (d ? setDraft(d) : router.replace("/tanisma")));
  }, []);
  useEffect(() => {
    if (!draft) return;
    const t = setTimeout(() => {
      haptic("success");
      setFire(1);
    }, 350);
    return () => clearTimeout(t);
  }, [draft]);

  const plan = useMemo(() => (draft ? draftPlan(draft) : null), [draft]);
  const season = useMemo(() => (draft ? draftSeason(draft) : null), [draft]);
  if (!draft || !plan) return <Loading />;
  const sum = planSummary(plan);
  const weak = weakerSection(draft.profile);
  const focusLine = weak
    ? `${weak} tarafına ağırlık verdim`
    : `${sum.bySubject.slice(0, 2).map(([s]) => s).join(" ve ")} öne çıkıyor`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent", paddingHorizontal: space(6), paddingBottom: space(4), justifyContent: "space-between" }}>
      <View style={{ alignItems: "center", marginTop: space(10) }}>
        <Pop>
          <LiveMascot size={210} pose="kutluyorTam" halo />
        </Pop>
        <Appear delay={250}>
          <Text style={[type.h1, { fontSize: 36, textAlign: "center", marginTop: space(4) }]}>İlk haftan hazır!</Text>
        </Appear>
        <Appear delay={380}>
          <Text style={[type.body, { textAlign: "center", color: colors.muted, marginTop: space(2) }]}>
            Netlerine, eksik konularına ve boş zamanına göre hazırladım; {focusLine}.
            {season ? (
              <Text>
                {"\n"}
                <Text style={{ color: colors.text, fontFamily: fonts.semibold }}>
                  {draft.profile.track}'ye {season.weeks.length} hafta var
                </Text>
                : {season.phases.map((ph) => PHASE_LABEL[ph.phase].toLocaleLowerCase("tr-TR")).join(" → ")}.
              </Text>
            ) : null}
          </Text>
        </Appear>
        <View style={{ flexDirection: "row", gap: space(2), marginTop: space(6), alignSelf: "stretch" }}>
          <Stat value={sum.studyDays} label="çalışma günü" delay={500} />
          <Stat value={Math.round(sum.totalMinutes / 6) / 10} decimals={1} label="saat toplam" delay={600} />
          <Stat value={plan.tasks.length} label="görev" delay={700} />
        </View>
      </View>
      <Appear delay={850}>
        <Button title="İlk programını gör  →" onPress={() => router.replace("/onizleme")} />
      </Appear>
      <Confetti fire={fire} originY={0.25} />
    </SafeAreaView>
  );
}
