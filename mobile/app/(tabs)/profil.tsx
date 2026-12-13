/**
 * Profil: kimlik, paket ve paketlere geçiş, koçluk talebi durumu,
 * veli erişim kodu (LGS), hesap işlemleri.
 */
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Constants from "expo-constants";
import { TIER_LABEL } from "@cita/core";
import { MascotAvatar } from "@/components/Mascot";
import { Appear, Pop } from "@/components/motion";
import { Button, Card, ConfirmDialog, Row, type ConfirmRequest } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { openManageSubscriptions, restorePurchases } from "@/lib/billing";
import { notify } from "@/lib/photoAsk";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { aiAllowed, getConsent, openLegal, recordConsent } from "@/lib/consent";
import { colors, fonts, glow, radius, space, type } from "@/lib/theme";

type Req = { status: string; created_at: string } | null;
const REQ_LABEL: Record<string, string> = { new: "Talebin alındı, ekibimiz iletişime geçecek", contacted: "Ekibimiz seninle iletişimde", matched: "Koçunla eşleştin", closed: "Kapandı" };

function Pill({ text, tone }: { text: string; tone: string }) {
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: tone, backgroundColor: "rgba(255,255,255,0.04)" }}>
      <Text style={{ color: tone, fontFamily: fonts.bold, fontSize: 12 }}>{text}</Text>
    </View>
  );
}

function LinkRow({ icon, title, sub, onPress, tone = colors.text }: { icon: string; title: string; sub?: string; onPress: () => void; tone?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Row style={{ flexWrap: "nowrap", paddingVertical: space(3) }}>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 16 }}>{icon}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: tone, fontFamily: fonts.semibold, fontSize: 15 }}>{title}</Text>
          {sub ? <Text style={[type.small, { marginTop: 1 }]}>{sub}</Text> : null}
        </View>
        <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
      </Row>
    </Pressable>
  );
}

export default function Profil() {
  const { profile, session, tier, signOut, refresh } = useAuth();
  const [req, setReq] = useState<Req>(null);
  const [parentCode, setParentCode] = useState<{ code: string; expires_at: string } | null>(null);
  const [ai, setAi] = useState<boolean | null>(null);
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      supabase
        .from("coaching_requests")
        .select("status, created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => setReq((data as Req) ?? null), () => undefined);
      void getConsent().then((c) => setAi(aiAllowed(c)), () => setAi(null));
    }, [])
  );

  const makeParentCode = async () => {
    const { data, error } = await supabase.rpc("cita_create_parent_code");
    if (error) return Alert.alert("Çita", "Veli kodu yalnızca LGS öğrencileri için.");
    setParentCode(data as { code: string; expires_at: string });
  };

  // Onaylar uygulama içi pencereyle (web'de confirm() engellenebiliyor); iOS/Android'de yerel uyarı.
  const [ask, setAsk] = useState<ConfirmRequest | null>(null);
  const confirmBox = (title: string, msg: string, ok: string, fn: () => void) => {
    if (Platform.OS === "web") return setAsk({ title, message: msg, ok, onConfirm: fn });
    Alert.alert(title, msg, [{ text: "Vazgeç", style: "cancel" }, { text: ok, style: "destructive", onPress: fn }]);
  };

  const logout = () =>
    confirmBox("Çıkış yap", "Hesabından çıkış yapılsın mı?", "Çıkış yap", () => {
      void signOut().then(() => router.replace("/hosgeldin"));
    });

  const toggleAi = () => {
    if (ai) {
      confirmBox("Yapay zekâ iznini geri al", "Sohbet ve fotoğrafla soru çözümü kapanır; programın çalışmaya devam eder.", "Geri al", () =>
        void recordConsent("ai", false).then(() => setAi(false))
      );
    } else {
      void recordConsent("ai", true).then(() => setAi(true));
    }
  };

  const deleteAccount = () =>
    confirmBox(
      "Hesabını kalıcı olarak sil",
      `Hesabın, programın, sohbetlerin ve soru fotoğrafların kalıcı olarak silinir; geri alınamaz. ${Platform.OS === "android" ? "Google Play aboneliğin varsa önce Google Play'den" : "App Store aboneliğin varsa önce Apple hesabından"} iptal et, silme aboneliği durdurmaz.`,
      "Hesabımı sil",
      async () => {
        setDeleting(true);
        try {
          await api("/api/cita/me", { method: "DELETE", body: { confirm: "SIL" } });
          await signOut();
          router.replace("/hosgeldin");
        } catch {
          Alert.alert("Çita", "Hesap silinemedi, tekrar dene.");
        } finally {
          setDeleting(false);
        }
      }
    );

  const tierTone = tier === "bire_bir" ? colors.violet : tier === "plus" ? colors.orangeSoft : colors.muted;
  const email = session?.user.email ?? profile?.email ?? "";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(10) }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: "center", marginTop: space(2), marginBottom: space(4) }}>
        <Pop>
          <View style={[{ borderRadius: 60, padding: 3 }, glow(colors.orange, 16, 0.4, 0)]}>
            <LinearGradient colors={[colors.orangeHi, colors.violet]} style={{ borderRadius: 60, padding: 3 }}>
              <MascotAvatar size={104} />
            </LinearGradient>
          </View>
        </Pop>
        <Appear delay={100}>
          <Text style={[type.h1, { textAlign: "center", marginTop: space(3) }]}>{profile?.full_name || "Öğrenci"}</Text>
        </Appear>
        <Appear delay={160}>
          <Text style={[type.small, { textAlign: "center" }]}>{email}</Text>
        </Appear>
        <Appear delay={220} style={{ flexDirection: "row", gap: space(2), marginTop: space(3) }}>
          {profile?.track ? <Pill text={profile.track} tone={colors.cyan} /> : null}
          <Pill text={TIER_LABEL[tier]} tone={tierTone} />
        </Appear>
      </View>

      <Appear delay={260}>
        <Card accent={tier === "free"}>
          <Text style={type.label}>Üyeliğin</Text>
          <Text style={[type.h2, { color: tierTone === colors.muted ? colors.text : tierTone, marginTop: 2 }]}>{TIER_LABEL[tier]}</Text>
          <Text style={[type.small, { marginTop: 2 }]}>
            {tier === "free" ? "Ücretsizde ilk haftan, 3 soru çözümü ve 3 Çita mesajı var. Çita+ ile her hafta program, günde 30 Çita mesajı ve 10 soru." : tier === "plus" ? "Yapay zekâ özelliklerin açık. Gerçek bir koç istersen Bire Bir'e geçebilirsin." : "Koçun ve haftalık görüşmelerin aktif."}
          </Text>
          {tier !== "bire_bir" ? <Button title={tier === "free" ? "Paketleri karşılaştır" : "Bire Bir'i incele"} onPress={() => router.push("/uyelik")} /> : null}
        </Card>
      </Appear>

      <Appear delay={320}>
        <Card style={{ paddingVertical: space(1) }}>
          {tier === "bire_bir" ? <LinkRow icon="🤝" title="Bire Bir paketim" sub="Koçun, görüşmelerin" onPress={() => router.push("/birebir")} /> : null}
          {req && req.status !== "closed" ? (
            <LinkRow icon="📨" title="Koçluk talebin" sub={REQ_LABEL[req.status] ?? req.status} onPress={() => router.push("/bire-bir-talep")} tone={colors.violet} />
          ) : null}
          <LinkRow icon="📊" title="Gelişimim" sub="Seri, rozetler, denemeler" onPress={() => router.push("/gelisim")} />
          <LinkRow icon="🧾" title="Aboneliği yönet" sub={Platform.OS === "android" ? "Google Play → Abonelikler" : "Apple Kimliği → Abonelikler"} onPress={() => openManageSubscriptions()} />
          <LinkRow icon="↺" title="Satın alımları geri yükle" onPress={() => void restorePurchases().then(async (m) => { notify(m); await refresh(); }).catch(() => notify("Geri yükleme tamamlanamadı."))} />
        </Card>
      </Appear>

      {profile?.track === "LGS" ? (
        <Appear delay={380}>
          <Card>
            <Text style={type.h3}>Veli erişimi</Text>
            <Text style={[type.small, { marginTop: 2 }]}>Velin kendi cihazından bağlanır; haftalık plan tamamlama, çalışma süresi ve net trendini görür. Sohbetlerin ve soru fotoğrafların görünmez.</Text>
            {parentCode ? (
              <Pressable onPress={makeParentCode}>
                <Pop>
                  <Text style={[type.h1, { letterSpacing: 6, color: colors.orangeSoft, marginTop: space(3), textAlign: "center" }]}>{parentCode.code}</Text>
                </Pop>
                <Text style={[type.small, { textAlign: "center" }]}>24 saat geçerli, tek kullanımlık. Yenilemek için dokun.</Text>
              </Pressable>
            ) : (
              <Button small kind="secondary" title="Veli kodu oluştur" onPress={makeParentCode} />
            )}
          </Card>
        </Appear>
      ) : null}

      <Appear delay={400}>
        <Card style={{ paddingVertical: space(1) }}>
          <LinkRow icon="🤖" title="Yapay zekâ izni" sub={ai === null ? "…" : ai ? "Açık · mesajların yanıt için Anthropic'e gönderilir" : "Kapalı · sohbet ve soru çözümü kapalı"} onPress={toggleAi} />
          <LinkRow icon="🔒" title="Gizlilik Politikası" onPress={() => void openLegal("gizlilik")} />
          <LinkRow icon="📄" title="KVKK Aydınlatma Metni" onPress={() => void openLegal("kvkk")} />
          <LinkRow icon="📜" title="Kullanım Koşulları" onPress={() => void openLegal("kosullar")} />
          <LinkRow icon="💬" title="Destek" onPress={() => void openLegal("destek")} />
        </Card>
      </Appear>

      <Appear delay={440}>
        <Button kind="ghost" title="Çıkış yap" onPress={logout} />
        <Button kind="ghost" title={deleting ? "Siliniyor…" : "Hesabımı sil"} onPress={deleteAccount} disabled={deleting} />
        <Text style={[type.small, { textAlign: "center", marginTop: space(3), fontSize: 11 }]}>
          Çita {Constants.expoConfig?.version ?? ""}
        </Text>
      </Appear>
      <ConfirmDialog request={ask} onClose={() => setAsk(null)} />
    </ScrollView>
  );
}
