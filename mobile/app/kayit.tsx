import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Alert, Pressable, Text } from "react-native";
import { Mascot } from "@/components/Mascot";
import { Button, CheckBox, Disclosure, ErrorText, Field, H1, P, Row, Screen } from "@/components/ui";
import { openLegal, recordConsent, rememberTermsAccepted } from "@/lib/consent";
import { colors, fonts, type } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import { loadDraft, type Draft } from "@/lib/draft";
import { importPendingDraft, routeAfterImport } from "@/lib/afterAuth";
import { useAuth } from "@/lib/auth";

export default function Kayit() {
  const { refresh } = useAuth();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachCode, setCoachCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [waitingEmail, setWaitingEmail] = useState(false);
  const [terms, setTerms] = useState(false);
  const [age, setAge] = useState(false);

  useEffect(() => {
    loadDraft().then(setDraft);
  }, []);

  const submit = async () => {
    setError(null);
    if (!name.trim() || !email.trim()) return setError("Adını ve e-postanı yaz.");
    if (password.length < 8) return setError("Şifre en az 8 karakter olmalı.");
    if (!age) return setError("Devam etmek için yaş beyanını onayla.");
    if (!terms) return setError("Devam etmek için Kullanım Koşulları'nı ve Gizlilik Politikası'nı onayla.");
    setBusy(true);
    try {
      const code = coachCode.trim();
      if (code) {
        // İsteğe bağlı referans (koç) kodu: eski eşleşme akışı korunur, kod doğrulanır.
        const { data: coachId, error: rpcErr } = await supabase.rpc("resolve_coach", { code });
        if (rpcErr) return setError("Referans kodu doğrulanamadı. Tekrar dene.");
        if (!coachId) return setError("Bu referans kodu bulunamadı. Boş bırakabilirsin; referans kodu zorunlu değil.");
      }
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            role: "student",
            track: draft?.profile.track ?? "YKS",
            ...(code ? { coach_code: code } : {}),
          },
        },
      });
      if (err) return setError(err.message.includes("registered") ? "Bu e-posta ile hesap var. Giriş yap; programın hesabına taşınır." : err.message);
      if (!data.session) {
        await rememberTermsAccepted(); // e-posta doğrulanıp giriş yapılınca sunucuya yazılır
        setWaitingEmail(true);
        return;
      }
      await recordConsent("terms").catch(() => rememberTermsAccepted());
      const { result, message } = await importPendingDraft();
      await refresh();
      if (message) Alert.alert("Çita", message);
      router.replace(routeAfterImport(result));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt tamamlanamadı. Taslağın cihazında duruyor; tekrar deneyebilirsin.");
    } finally {
      setBusy(false);
    }
  };

  if (waitingEmail) {
    return (
      <Screen>
        <Mascot size={110} pose="gosteriyor" />
        <H1>E-postanı doğrula</H1>
        <P>Gelen kutundaki bağlantıya tıkla, sonra giriş yap. Programın bu cihazda bekliyor; girişte hesabına taşınacak.</P>
        <Button title="Giriş yap" onPress={() => router.replace("/giris")} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Row>
        <Mascot size={56} pose="kararli" />
        <P>Programını kaydetmek için hesap aç. Ücretsiz.</P>
      </Row>
      <H1>Hesap aç</H1>
      <Field label="Ad soyad" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="En az 8 karakter" />
      <Disclosure
        icon="#"
        title="Referans kodum var"
        subtitle="İsteğe bağlı · koçunun verdiği kodu buraya gir"
        open={coachOpen}
        onToggle={() => setCoachOpen(!coachOpen)}
      >
        <Field label="Referans kodu" value={coachCode} onChangeText={setCoachCode} autoCapitalize="characters" placeholder="Örn. K7M2QX" />
      </Disclosure>
      <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <CheckBox checked={age} onPress={() => setAge(!age)} size={22} />
        <Pressable style={{ flex: 1 }} onPress={() => setAge(!age)}>
          <Text style={[type.small, { color: colors.text }]}>13 yaşından büyüğüm. 18 yaşından küçüksem hesabımı velimin bilgisi ve onayıyla açıyorum.</Text>
        </Pressable>
      </Row>
      <Row style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <CheckBox checked={terms} onPress={() => setTerms(!terms)} size={22} />
        <Text style={[type.small, { flex: 1, color: colors.text }]}>
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold }} onPress={() => openLegal("kosullar")}>Kullanım Koşulları</Text>
          {"'nı ve "}
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold }} onPress={() => openLegal("gizlilik")}>Gizlilik Politikası</Text>
          {"'nı kabul ediyorum; "}
          <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold }} onPress={() => openLegal("kvkk")}>KVKK Aydınlatma Metni</Text>
          {"'ni okudum."}
        </Text>
      </Row>
      <ErrorText>{error}</ErrorText>
      <Button title="Programı Kaydet ve Başla" loading={busy} onPress={submit} />
      <Button title="Zaten hesabım var" kind="ghost" onPress={() => router.replace("/giris")} />
    </Screen>
  );
}
