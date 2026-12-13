/**
 * İlk program kaydedildikten hemen sonra gösterilen Çita+ teklifi (bir kez: taslak hesaba
 * aktarıldığı an). Öğrenci ilk haftasını gördü; burada sınava kadar planının kapsamı ve
 * Çita+ seçenekleri (sınava kadar / aylık) gösterilir. "Ücretsiz devam et" her zaman açık.
 */
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { DEFAULT_CHAT_LIMITS, DEFAULT_PHOTO_LIMITS, PHASE_LABEL, type SeasonPlan } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Appear } from "@/components/motion";
import { PlusOffer } from "@/components/PlusOffer";
import { Button, Card, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { loadSeason } from "@/lib/data";
import { colors, fonts, space, type } from "@/lib/theme";

export default function Teklif() {
  const { tier, refresh } = useAuth();
  const [season, setSeason] = useState<SeasonPlan | null>(null);

  useEffect(() => {
    if (tier !== "free") router.replace("/");
  }, [tier]);
  useEffect(() => {
    loadSeason().then(setSeason, () => setSeason(null));
  }, []);

  const later = season ? Math.max(0, season.weeks.length - 1) : null;
  const bullets = [
    later ? `İlk haftan hazır; kalan ${later} haftanın programı her hafta otomatik gelir` : "Her hafta seviyene göre yeni program",
    `Günde ${DEFAULT_PHOTO_LIMITS.plus} soru fotoğrafı: ipucu ve adım adım çözüm`,
    `Çita ile günde ${DEFAULT_CHAT_LIMITS.plus} mesaj`,
    "Yanlış defteri, hata analizi ve kişisel tekrar oturumları",
  ];

  return (
    <Screen>
      <Appear>
        <Row style={{ flexWrap: "nowrap", marginBottom: space(2) }}>
          <Mascot size={92} pose="kutluyor" />
          <View style={{ flex: 1 }}>
            <Text style={[type.h1, { fontSize: 26 }]}>İlk haftan kaydedildi!</Text>
            <Text style={[type.body, { color: colors.muted, marginTop: space(1) }]}>
              {season
                ? `Sınava ${season.weeks.length} hafta var: ${season.phases.map((p) => PHASE_LABEL[p.phase].toLocaleLowerCase("tr-TR")).join(" → ")}.`
                : "Sınava kadar planın hazır."}
            </Text>
          </View>
        </Row>
      </Appear>

      <Appear delay={120}>
        <Card accent>
          <Text style={type.h3}>Sınava kadar her hafta Çita+ ile</Text>
          <View style={{ marginTop: space(2), gap: space(1.5) }}>
            {bullets.map((b) => (
              <Row key={b} style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                <Text style={{ color: colors.orangeSoft, fontFamily: fonts.extrabold }}>✓</Text>
                <Text style={[type.body, { flex: 1, fontSize: 14 }]}>{b}</Text>
              </Row>
            ))}
          </View>
        </Card>
      </Appear>

      <Appear delay={220}>
        <PlusOffer
          label="Devam et"
          onDone={async () => {
            await refresh();
            router.replace("/");
          }}
        />
      </Appear>

      <Button kind="ghost" title="Şimdilik ücretsiz devam et" onPress={() => router.replace("/")} />
      <Text style={[type.small, { textAlign: "center" }]}>
        Ücretsiz pakette ilk haftan, toplam {DEFAULT_PHOTO_LIMITS.free} soru çözümü ve {DEFAULT_CHAT_LIMITS.free} Çita mesajı açık kalır.
      </Text>
    </Screen>
  );
}
