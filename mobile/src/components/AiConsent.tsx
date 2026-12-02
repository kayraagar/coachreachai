/**
 * Yapay zekâ veri paylaşımı izni (App Store 5.1.2(i), KVKK açık rıza).
 * İzin verilmeden sohbet ve fotoğrafla soru çözümü çalışmaz; sunucu da kontrol eder.
 * useAiConsent: izin durumunu yükler; AiConsentCard: izin isteyen kart.
 */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Mascot } from "@/components/Mascot";
import { Appear, haptic } from "@/components/motion";
import { Button, Card, Row } from "@/components/ui";
import { aiAllowed, getConsent, openLegal, recordConsent } from "@/lib/consent";
import { colors, fonts, space, type } from "@/lib/theme";

export function useAiConsent() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const reload = useCallback(async () => setAllowed(aiAllowed(await getConsent().catch(() => null))), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const grant = useCallback(async () => {
    await recordConsent("ai", true);
    haptic("success");
    setAllowed(true);
  }, []);
  return { allowed, grant, reload, setAllowed };
}

export function AiConsentCard({ onGrant, compact }: { onGrant: () => Promise<void>; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Appear>
      <Card accent>
        <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          {compact ? null : <Mascot size={64} pose="gosteriyor" />}
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Yapay zekâ için izin</Text>
            <Text style={[type.small, { marginTop: 4, color: colors.text }]}>
              Çita&apos;nın sorularını yanıtlayabilmesi için mesajların, soru fotoğrafların ve yanıt için gereken program bilgilerin
              (ad, sınav, netler, haftalık program) Anthropic&apos;in Claude yapay zekâsına (ABD) gönderilir. Anthropic bu verileri
              model eğitimi için kullanmaz.
            </Text>
            <Text style={[type.small, { marginTop: 4 }]}>
              İzin isteğe bağlıdır; vermezsen programın çalışmaya devam eder. Profil ekranından istediğin zaman geri alabilirsin.
            </Text>
          </View>
        </Row>
        <Pressable onPress={() => openLegal("kvkk")} hitSlop={6} style={{ marginTop: space(2) }}>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>KVKK Aydınlatma Metni ve Gizlilik Politikası →</Text>
        </Pressable>
        {err ? <Text style={{ color: colors.danger, marginTop: 6, fontSize: 12 }}>{err}</Text> : null}
        <Button
          title="İzin veriyorum"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            setErr(null);
            try {
              await onGrant();
            } catch {
              setErr("Kaydedilemedi, tekrar dene.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </Card>
    </Appear>
  );
}
