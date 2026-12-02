/**
 * Üyelikler: Ücretsiz / Çita+ / Çita Bire Bir karşılaştırması ve altında
 * satın alma yolları. Çita+ mağazadan (App Store / Google Play) alınır;
 * Bire Bir için koçluk talep formu açılır, ekip iletişime geçip koç eşleştirir.
 * Özellik listesi @cita/core entitlements ile aynıdır (uydurma vaat yok).
 */
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { DEFAULT_CHAT_LIMITS, DEFAULT_PHOTO_LIMITS, PLUS_MONTHLY_PRICE_TL, TIER_LABEL, type Tier } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Appear } from "@/components/motion";
import { PurchaseSheet } from "@/components/PurchaseSheet";
import { Button, Card, P, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { billingStatus, restorePurchases, type BillingStatus } from "@/lib/billing";
import { notify } from "@/lib/photoAsk";
import { openLegal } from "@/lib/consent";
import { colors, fonts, glow, radius, space, type } from "@/lib/theme";

type Cell = boolean | string;
const ROWS: { label: string; free: Cell; plus: Cell; bire: Cell }[] = [
  { label: "Kişisel çalışma programı", free: "İlk hafta", plus: "Her hafta", bire: "Her hafta" },
  { label: "Çita ile sohbet", free: `${DEFAULT_CHAT_LIMITS.free} mesaj`, plus: `${DEFAULT_CHAT_LIMITS.plus}/gün`, bire: `${DEFAULT_CHAT_LIMITS.bire_bir}/gün` },
  { label: "Soru çözümü (fotoğrafla)", free: `${DEFAULT_PHOTO_LIMITS.free} soru`, plus: `${DEFAULT_PHOTO_LIMITS.plus}/gün`, bire: `${DEFAULT_PHOTO_LIMITS.bire_bir}/gün` },
  { label: "Deneme takibi, seri, rozetler", free: true, plus: true, bire: true },
  { label: "Yanlış defteri", free: false, plus: true, bire: true },
  { label: "Tekrarlayan hata analizi", free: false, plus: true, bire: true },
  { label: "Kişisel tekrar oturumları", free: false, plus: true, bire: true },
  { label: "Verine göre program önerileri", free: false, plus: true, bire: true },
  { label: "Sana özel atanmış koç", free: false, plus: false, bire: true },
  { label: "Haftalık canlı koç görüşmesi", free: false, plus: false, bire: true },
  { label: "Programın koç onayından geçer", free: false, plus: false, bire: true },
];

function Mark({ v, tone }: { v: Cell; tone: string }) {
  if (typeof v === "string") return <Text style={{ color: tone, fontFamily: fonts.bold, fontSize: 12, textAlign: "center" }}>{v}</Text>;
  return v ? <Text style={{ color: tone, fontFamily: fonts.extrabold, fontSize: 14 }}>✓</Text> : <Text style={{ color: colors.muted, opacity: 0.5 }}>—</Text>;
}

function Compare({ tier }: { tier: Tier }) {
  const head = (label: string, t: Tier, tone: string) => (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ color: tone, fontFamily: fonts.bold, fontSize: 12, textAlign: "center" }}>{label}</Text>
      {tier === t ? <Text style={{ color: colors.muted, fontSize: 10 }}>(şu an)</Text> : null}
    </View>
  );
  return (
    <Card style={{ padding: space(3) }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", paddingBottom: space(2), borderBottomWidth: 1, borderColor: colors.line }}>
        <View style={{ flex: 2.1 }} />
        {head("Ücretsiz", "free", colors.muted)}
        {head("Çita+", "plus", colors.orangeSoft)}
        {head("Bire Bir", "bire_bir", colors.violet)}
      </View>
      {ROWS.map((r, i) => (
        <Appear key={r.label} delay={i * 35} from={6}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: space(2.25), borderBottomWidth: i < ROWS.length - 1 ? 1 : 0, borderColor: "rgba(140,170,230,0.07)" }}>
            <Text style={[type.small, { flex: 2.1, color: colors.text, fontSize: 13 }]}>{r.label}</Text>
            <View style={{ flex: 1, alignItems: "center" }}><Mark v={r.free} tone={colors.text} /></View>
            <View style={{ flex: 1, alignItems: "center" }}><Mark v={r.plus} tone={colors.orangeSoft} /></View>
            <View style={{ flex: 1, alignItems: "center" }}><Mark v={r.bire} tone={colors.violet} /></View>
          </View>
        </Appear>
      ))}
    </Card>
  );
}

function PlanCard({
  title, tag, tone, gradient, bullets, pose, price, priceNote, children,
}: {
  title: string; tag: string; tone: string; gradient: readonly [string, string, ...string[]]; bullets: string[]; pose: "fikir" | "gururlu";
  /** Örn. '499,99 TL'; verilmezse fiyat satırı gösterilmez. */
  price?: string; priceNote?: string; children: React.ReactNode;
}) {
  return (
    <View style={[{ borderRadius: radius.lg, padding: 1.5, marginBottom: space(4) }, glow(tone, 18, 0.3, 6)]}>
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 1.5 }}>
        <LinearGradient colors={["#1B2C54", "#0F1A35"]} style={{ borderRadius: radius.lg - 1.5, padding: space(4) }}>
          <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <View style={{ alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, marginBottom: space(1.5) }}>
                <Text style={{ color: tone, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.5 }}>{tag}</Text>
              </View>
              <Text style={[type.h1, { fontSize: 26 }]}>{title}</Text>
              {price ? (
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4, marginTop: space(1) }}>
                  <Text style={{ color: tone, fontFamily: fonts.extrabold, fontSize: 24 }}>{price}</Text>
                  <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 14 }}>/ ay</Text>
                </View>
              ) : null}
              {priceNote ? <Text style={[type.small, { marginTop: 2 }]}>{priceNote}</Text> : null}
            </View>
            <Mascot size={78} pose={pose} />
          </Row>
          <View style={{ marginTop: space(2), marginBottom: space(2), gap: space(1.5) }}>
            {bullets.map((b) => (
              <Row key={b} style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                <Text style={{ color: tone, fontFamily: fonts.extrabold }}>✓</Text>
                <Text style={[type.body, { flex: 1, fontSize: 14 }]}>{b}</Text>
              </Row>
            ))}
          </View>
          {children}
        </LinearGradient>
      </LinearGradient>
    </View>
  );
}

export default function Uyelik() {
  const { tier, refresh } = useAuth();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const load = useCallback(async () => setStatus(await billingStatus().catch(() => null)), []);
  useEffect(() => {
    void load();
  }, [load]);
  const done = async () => {
    await refresh();
    await load();
  };

  return (
    <Screen>
      <Row style={{ flexWrap: "nowrap" }}>
        <Mascot size={86} pose="gosteriyor" />
        <View style={{ flex: 1 }}>
          <Text style={[type.h1, { fontSize: 26 }]}>Hedefine daha hızlı koş</Text>
          <P muted>Şu an: {TIER_LABEL[tier]}. Paketleri karşılaştır, sana uyanı seç.</P>
        </View>
      </Row>

      <Compare tier={tier} />

      <PlanCard
        title="Çita+"
        tag="YAPAY ZEKÂ · HEMEN BAŞLA"
        price={`${PLUS_MONTHLY_PRICE_TL} TL`}
        priceNote="Aylık otomatik yenilenir, istediğin zaman iptal edebilirsin"
        tone={colors.orangeSoft}
        gradient={[colors.orangeHi, colors.orange, "rgba(255,122,26,0.2)"]}
        pose="fikir"
        bullets={[
          `Her hafta yeni kişisel program, Çita ile günde ${DEFAULT_CHAT_LIMITS.plus} mesaj`,
          `Günde ${DEFAULT_PHOTO_LIMITS.plus} soru fotoğrafı: ipucu ve tam çözüm`,
          "Yanlış defteri ve tekrarlayan hata analizi",
          "Hatalarına göre kişisel tekrar oturumları",
        ]}
      >
        {tier === "free" ? (
          <PurchaseSheet product="cita_plus_monthly" label="Çita+'ya geç" onDone={done} />
        ) : (
          <Text style={[type.body, { color: colors.success, fontFamily: fonts.semibold }]}>✓ Çita+ özelliklerin açık</Text>
        )}
        {/* App Store 3.1.2: abonelik adı, süresi, fiyatı, otomatik yenileme ve koşul/gizlilik bağlantıları */}
        <Text style={[type.small, { marginTop: space(1), textAlign: "center" }]}>
          Çita+ aylık abonelik · {PLUS_MONTHLY_PRICE_TL} TL / ay. Ödeme onayla Apple hesabından alınır. Abonelik, dönem bitiminden en az 24 saat önce
          iptal edilmezse otomatik yenilenir; Ayarlar → Apple Kimliği → Abonelikler'den yönetebilir ve iptal edebilirsin.
        </Text>
        <Row style={{ justifyContent: "center", marginTop: space(1) }}>
          <Text onPress={() => void openLegal("kosullar")} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Kullanım Koşulları (EULA)</Text>
          <Text style={[type.small, { fontSize: 12 }]}>·</Text>
          <Text onPress={() => void openLegal("gizlilik")} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Gizlilik Politikası</Text>
          <Text style={[type.small, { fontSize: 12 }]}>·</Text>
          <Text onPress={() => void restorePurchases().then(async (m) => { notify(m); await load(); await refresh(); }).catch(() => notify("Geri yükleme tamamlanamadı."))} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Satın alımları geri yükle</Text>
        </Row>
      </PlanCard>

      <PlanCard
        title="Çita Bire Bir"
        tag="20+ KOÇ HAVUZU"
        tone={colors.violet}
        gradient={[colors.violet, "#5E8BFF", "rgba(63,216,255,0.4)"]}
        pose="gururlu"
        bullets={[
          "20'den fazla koç havuzumuzdan sana uygun koçunla eşleş",
          "Her hafta canlı görüşme, aradaki günlerde takip",
          "Programın koçunun onayından geçer; Çita+ dahil",
        ]}
      >
        {tier === "bire_bir" ? (
          <Button title="Bire Bir paketim" kind="secondary" onPress={() => router.push("/birebir")} />
        ) : (
          <Button title="Koçluk talebi oluştur  →" onPress={() => router.push("/bire-bir-talep")} />
        )}
        <Text style={[type.small, { marginTop: space(1), textAlign: "center" }]}>Formu doldur, ekibimiz seninle iletişime geçsin.</Text>
      </PlanCard>
      <P muted>
        Ücretsiz pakette ilk haftalık programın, toplam {DEFAULT_PHOTO_LIMITS.free} soru çözümü ve {DEFAULT_CHAT_LIMITS.free} Çita mesajı var; deneme takibi, seri ve rozetler her zaman açık.
      </P>
    </Screen>
  );
}
