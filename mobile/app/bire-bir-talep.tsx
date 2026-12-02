/**
 * Çita Bire Bir koçluk talep formu. Gönderilince ekip iletişime geçip
 * 20+ koç havuzundan uygun koçla eşleştirir (bkz. migration 013).
 * Açık talep varsa form yerine durum gösterilir; tekrar gönderim çift kayıt yazmaz.
 */
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Confetti } from "@/components/Confetti";
import { LiveMascot } from "@/components/LiveMascot";
import { Mascot } from "@/components/Mascot";
import { Appear, haptic, Pop } from "@/components/motion";
import { Button, Card, Chip, ErrorText, Field, Loading, P, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { colors, fonts, space, type } from "@/lib/theme";

type Open = { id: string; created_at: string; status: string };
const CONTACT = [
  { v: "telefon", l: "Telefon" },
  { v: "whatsapp", l: "WhatsApp" },
  { v: "e-posta", l: "E-posta" },
];
const TIMES = [
  { v: "sabah", l: "Sabah" },
  { v: "öğlen", l: "Öğlen" },
  { v: "akşam", l: "Akşam" },
  { v: "farketmez", l: "Farketmez" },
];
const GRADES: Record<string, string[]> = {
  LGS: ["7. sınıf", "8. sınıf"],
  YKS: ["11. sınıf", "12. sınıf", "Mezun"],
};

function Done({ already, date }: { already: boolean; date?: string }) {
  const [fire, setFire] = useState(0);
  useEffect(() => {
    if (already) return;
    haptic("success");
    const t = setTimeout(() => setFire(1), 200);
    return () => clearTimeout(t);
  }, [already]);
  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={{ alignItems: "center", marginTop: space(8) }}>
          <Pop>
            <LiveMascot size={190} pose={already ? "gururlu" : "kutluyorTam"} halo />
          </Pop>
        </View>
        <Text style={[type.h1, { textAlign: "center", marginTop: space(4) }]}>{already ? "Talebin bize ulaşmıştı" : "Talebin bize ulaştı!"}</Text>
        <Text style={[type.body, { textAlign: "center", color: colors.muted, marginTop: space(2) }]}>
          {already
            ? `${date ? new Date(date).toLocaleDateString("tr-TR") + " tarihli talebin" : "Talebin"} değerlendiriliyor. Ekibimiz yakın zamanda seninle iletişime geçecek.`
            : "Yakın zamanda seninle iletişime geçeceğiz. 20'den fazla koç havuzumuzdan sana en uygun koçu birlikte seçeceğiz."}
        </Text>
        <Card style={{ marginTop: space(6) }}>
          <Text style={type.label}>Sırada ne var?</Text>
          {["Ekibimiz seni arar ya da yazar", "Hedefini ve programını konuşursunuz", "Sana uygun koçla eşleşirsin, haftalık görüşmeler başlar"].map((s, i) => (
            <Row key={s} style={{ flexWrap: "nowrap", marginTop: space(2) }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(139,108,255,0.2)", alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: colors.violet, fontFamily: fonts.bold, fontSize: 12 }}>{i + 1}</Text>
              </View>
              <Text style={[type.body, { flex: 1, fontSize: 14 }]}>{s}</Text>
            </Row>
          ))}
        </Card>
        <Button title="Ana sayfaya dön" onPress={() => router.replace("/anasayfa")} />
      </Screen>
      <Confetti fire={fire} originY={0.22} />
    </View>
  );
}

export default function BireBirTalep() {
  const { profile, session } = useAuth();
  const [open, setOpen] = useState<Open | null | undefined>(undefined);
  const [result, setResult] = useState<{ already: boolean; date?: string } | null>(null);
  const [name, setName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState("");
  const [pref, setPref] = useState("whatsapp");
  const [time, setTime] = useState("farketmez");
  const [grade, setGrade] = useState("");
  const [goal, setGoal] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    supabase
      .from("coaching_requests")
      .select("id, created_at, status")
      .in("status", ["new", "contacted"])
      .maybeSingle()
      .then(({ data }) => setOpen((data as Open | null) ?? null), () => setOpen(null));
  }, [session]);
  useEffect(() => {
    if (profile?.full_name && !name) setName(profile.full_name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.full_name]);

  if (!session) {
    return (
      <Screen>
        <Mascot size={110} pose="gosteriyor" />
        <Text style={type.h1}>Önce hesabını aç</Text>
        <P muted>Koçluk talebini hesabına bağlayabilmemiz için giriş yapmalısın.</P>
        <Button title="Giriş yap" onPress={() => router.push("/giris")} />
      </Screen>
    );
  }
  if (open === undefined) return <Loading />;
  if (result) return <Done already={result.already} date={result.date} />;
  if (open) return <Done already date={open.created_at} />;

  const digits = phone.replace(/\D/g, "");
  const valid = name.trim().length >= 2 && digits.length >= 10 && digits.length <= 13;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc("cita_request_coaching", {
      p_full_name: name.trim(), p_phone: phone.trim(), p_contact_pref: pref, p_contact_time: time,
      p_grade: grade, p_goal: goal.trim(), p_notes: notes.trim(),
    });
    setBusy(false);
    if (err) return setError(err.message.includes("phone") ? "Telefon numarasını kontrol et (örn. 0532 123 45 67)." : "Talep gönderilemedi, tekrar dene. Tekrar denemek güvenli.");
    const r = data as { status: string; created_at: string };
    setResult({ already: r.status === "already_open", date: r.created_at });
  };

  const grades = GRADES[profile?.track ?? "YKS"] ?? GRADES.YKS;
  return (
    <Screen>
      <Row style={{ flexWrap: "nowrap" }}>
        <Mascot size={84} pose="gururlu" />
        <View style={{ flex: 1 }}>
          <Text style={[type.h1, { fontSize: 24 }]}>Koçunla eşleşelim</Text>
          <P muted>20'den fazla koç havuzumuzdan sana uygun koçu seçmemiz için birkaç bilgi yeter.</P>
        </View>
      </Row>

      <Card>
        <Field label="Ad soyad" value={name} onChangeText={setName} autoComplete="name" />
        <Field label="Telefon" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="0532 123 45 67" />
        <Text style={[type.label, { marginBottom: space(2) }]}>Nasıl ulaşalım?</Text>
        <Row style={{ marginBottom: space(4) }}>
          {CONTACT.map((c) => <Chip key={c.v} label={c.l} selected={pref === c.v} onPress={() => setPref(c.v)} />)}
        </Row>
        <Text style={[type.label, { marginBottom: space(2) }]}>Ne zaman uygunsun?</Text>
        <Row style={{ marginBottom: space(4) }}>
          {TIMES.map((c) => <Chip key={c.v} label={c.l} selected={time === c.v} onPress={() => setTime(c.v)} />)}
        </Row>
        <Text style={[type.label, { marginBottom: space(2) }]}>Sınıfın</Text>
        <Row style={{ marginBottom: space(4) }}>
          {grades.map((g) => <Chip key={g} label={g} selected={grade === g} onPress={() => setGrade(grade === g ? "" : g)} />)}
        </Row>
        <Field label="Hedefin (isteğe bağlı)" value={goal} onChangeText={setGoal} placeholder={profile?.track === "LGS" ? "Örn. Kabataş Erkek Lisesi" : "Örn. İTÜ Bilgisayar"} maxLength={200} />
        <Field
          label="Koçuna not (isteğe bağlı)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Zorlandığın dersler, beklentin…"
          multiline
          maxLength={1000}
          style={{ minHeight: 90, textAlignVertical: "top" }}
        />
      </Card>
      <ErrorText>{error}</ErrorText>
      <Appear>
        <Button title="Talebi gönder" loading={busy} disabled={!valid} onPress={submit} />
      </Appear>
      <P muted>Bilgilerin yalnızca seninle iletişime geçmek ve koç eşleştirmek için kullanılır.</P>
    </Screen>
  );
}
