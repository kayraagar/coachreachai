/**
 * Çita+ satın alma seçenekleri: "Sınava kadar" (tek ödeme, yenilenmez) ve "Aylık" (otomatik yenilenir).
 * Sınava kadar paketi satıştaysa varsayılan seçimdir. Seçilen ürün PurchaseSheet ile satın alınır;
 * App Store 3.1.2 bilgilendirmesi (ad, süre, fiyat, yenileme, koşul/gizlilik, geri yükleme) altta durur.
 */
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { EXAM_PASS_ENDS_LABEL, PLUS_MONTHLY_PRICE_TL, examPassPrice, istanbulDate } from "@cita/core";
import { PurchaseSheet } from "@/components/PurchaseSheet";
import { Row } from "@/components/ui";
import type { ProductId } from "@/lib/billing";
import { openLegal } from "@/lib/consent";
import { colors, fonts, radius, space, type } from "@/lib/theme";

const fmtMonths = (m: number) => String(m).replace(".", ",");
const ANDROID = Platform.OS === "android";
const ACCOUNT = ANDROID ? "Google Play hesabından" : "Apple hesabından";
const MANAGE = ANDROID ? "Google Play → Ödemeler ve abonelikler" : "Ayarlar → Apple Kimliği → Abonelikler";

function Option({
  selected, onPress, title, price, unit, note, badge,
}: { selected: boolean; onPress: () => void; title: string; price: string; unit: string; note: string; badge?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} style={{ marginBottom: space(2) }}>
      <View
        style={{
          borderRadius: radius.md, borderWidth: 2, padding: space(3),
          borderColor: selected ? colors.orange : "rgba(140,170,230,0.18)",
          backgroundColor: selected ? "rgba(255,122,26,0.10)" : "rgba(26,43,80,0.45)",
        }}
      >
        {badge ? (
          <View style={{ position: "absolute", top: -11, right: space(3), backgroundColor: colors.orange, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 }}>
            <Text style={{ color: "#2B1300", fontFamily: fonts.extrabold, fontSize: 11 }}>{badge}</Text>
          </View>
        ) : null}
        <Row style={{ flexWrap: "nowrap", alignItems: "center" }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: selected ? colors.orange : colors.muted, alignItems: "center", justifyContent: "center" }}>
            {selected ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.orange }} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.h3, { fontSize: 16 }]}>{title}</Text>
            <Text style={[type.small, { marginTop: 2 }]}>{note}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: selected ? colors.orangeSoft : colors.text, fontFamily: fonts.extrabold, fontSize: 18 }}>{price} TL</Text>
            <Text style={[type.small, { fontSize: 11 }]}>{unit}</Text>
          </View>
        </Row>
      </View>
    </Pressable>
  );
}

export function PlusOffer({ onDone, onRestore, label = "Çita+'ya geç" }: { onDone: () => void; onRestore?: () => void; label?: string }) {
  const exam = examPassPrice(istanbulDate());
  const [product, setProduct] = useState<ProductId>(exam ? "cita_plus_sinav" : "cita_plus_monthly");

  return (
    <View>
      {exam ? (
        <Option
          selected={product === "cita_plus_sinav"}
          onPress={() => setProduct("cita_plus_sinav")}
          title="Sınava kadar"
          price={exam.tl}
          unit="tek ödeme"
          badge={exam.savingPct >= 10 ? `%${exam.savingPct} AVANTAJLI` : undefined}
          note={`${EXAM_PASS_ENDS_LABEL}'ye kadar (~${fmtMonths(exam.monthsLeft)} ay) · ayda ~${exam.monthlyEquivalent} TL'ye gelir · yenilenmez`}
        />
      ) : null}
      <Option
        selected={product === "cita_plus_monthly"}
        onPress={() => setProduct("cita_plus_monthly")}
        title="Aylık"
        price={PLUS_MONTHLY_PRICE_TL}
        unit="/ ay"
        note="Her ay otomatik yenilenir, istediğin zaman iptal et"
      />
      <PurchaseSheet key={product} product={product} label={label} onDone={onDone} />
      {/* App Store 3.1.2 / Google Play abonelik bilgilendirmesi */}
      <Text style={[type.small, { marginTop: space(1), textAlign: "center" }]}>
        {product === "cita_plus_sinav" && exam
          ? `Sınava kadar Çita+ · ${exam.tl} TL tek ödeme · ${EXAM_PASS_ENDS_LABEL}'ye kadar geçerli, otomatik yenilenmez. Ödeme onayla ${ACCOUNT} alınır.`
          : `Çita+ aylık abonelik · ${PLUS_MONTHLY_PRICE_TL} TL / ay. Ödeme onayla ${ACCOUNT} alınır. Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse otomatik yenilenir; ${MANAGE} bölümünden yönetebilir ve iptal edebilirsin.`}
      </Text>
      <Row style={{ justifyContent: "center", marginTop: space(1) }}>
        <Text onPress={() => void openLegal("kosullar")} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Kullanım Koşulları (EULA)</Text>
        <Text style={[type.small, { fontSize: 12 }]}>·</Text>
        <Text onPress={() => void openLegal("gizlilik")} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Gizlilik Politikası</Text>
        {onRestore ? (
          <>
            <Text style={[type.small, { fontSize: 12 }]}>·</Text>
            <Text onPress={onRestore} style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 12 }}>Satın alımları geri yükle</Text>
          </>
        ) : null}
      </Row>
    </View>
  );
}
