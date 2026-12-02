/**
 * Çita+ tanıtımı: önce öğrencinin KENDİ verisinden gerçek bir analiz örneği,
 * sonra Çita+'ya geçiş (ücretsiz deneme yok). Veri yetersizse kişisel bulgu yok.
 */
import { useCallback, useEffect, useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import type { AnalysisPreview } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { PurchaseSheet } from "@/components/PurchaseSheet";
import { Button, Card, H1, H2, Loading, P, Row, Screen } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { billingStatus, type BillingStatus } from "@/lib/billing";
import { colors, type } from "@/lib/theme";

export default function Plus() {
  const { refresh } = useAuth();
  const [preview, setPreview] = useState<AnalysisPreview | null>(null);
  const [status, setStatus] = useState<BillingStatus | null>(null);

  const load = useCallback(async () => {
    const [p, s] = await Promise.all([api<{ preview: AnalysisPreview }>("/api/cita/analysis-preview"), billingStatus()]);
    setPreview(p.preview);
    setStatus(s);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!preview || !status) return <Loading />;
  const done = async () => {
    await refresh();
    await load();
    router.back();
  };

  return (
    <Screen>
      <Row>
        <Mascot size={72} pose="fikir" />
        <H1>Çita+</H1>
      </Row>
      <P muted>Her hafta yeni program, Çita ile günde 30 mesaj, yanlış defteri, hata analizi, kişisel tekrar oturumları ve günde 10 soru fotoğrafı.</P>

      <H2>Senin verinden bir örnek</H2>
      <Card accent={preview.kind !== "insufficient"}>
        <Text style={type.h3}>{preview.title}</Text>
        <Text style={type.body}>{preview.body}</Text>
        {preview.evidence.length ? <Text style={[type.small, { marginTop: 6 }]}>Dayanak: {preview.evidence.length} kayıt</Text> : null}
      </Card>

      {status.tier !== "free" ? (
        <Card>
          <Text style={[type.body, { color: colors.success }]}>Çita+ özelliklerin açık.</Text>
        </Card>
      ) : (
        <PurchaseSheet product="cita_plus_monthly" label="Çita+'ya geç" onDone={done} />
      )}
      <Button kind="ghost" title="Şimdilik ücretsiz devam et" onPress={() => router.back()} />
      <P muted>Ücretsiz pakette ilk haftalık program, toplam 3 soru çözümü ve 3 Çita mesajı var; deneme takibi, hedef, seri ve rozetler her zaman açık.</P>
    </Screen>
  );
}
