import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { TIER_LABEL } from "@cita/core";
import { Mascot } from "@/components/Mascot";
import { Button, Card, Row, TestBadge } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { billingStatus, openManageSubscriptions, restorePurchases, type BillingStatus } from "@/lib/billing";
import { notify } from "@/lib/photoAsk";
import { supabase } from "@/lib/supabase";
import { colors, space, type } from "@/lib/theme";

type Session = { id: string; week_no: number; meeting_date: string; main_focus: string; coach_feedback: string };

export default function BireBir() {
  const { profile, tier } = useAuth();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, ws] = await Promise.all([
      billingStatus().catch(() => null),
      supabase.from("weekly_sessions").select("id, week_no, meeting_date, main_focus, coach_feedback").order("meeting_date", { ascending: false }).limit(10),
    ]);
    setStatus(s);
    setSessions((ws.data as Session[]) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const renewing = status?.subscriptions.find((s) => s.will_renew && ["trialing", "active", "grace"].includes(s.status));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "transparent" }} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}>
      <Row>
        <Mascot size={68} pose="gururlu" />
        <View style={{ flex: 1 }}>
          <Text style={type.h2}>Çita Bire Bir</Text>
          <Text style={type.small}>Aylık paket · haftalık canlı koç görüşmesi · görüşmeler arası takip · Çita+ dahil (günde 10 soru)</Text>
        </View>
      </Row>

      <Card style={{ marginTop: space(3) }}>
        <Text style={type.label}>Paketin</Text>
        <Text style={type.h2}>{TIER_LABEL[tier]}</Text>
        {status?.provider === "test" ? <TestBadge label="TEST MAĞAZASI" /> : null}
        {renewing ? (
          <Text style={type.small}>
            {renewing.is_trial ? "Deneme" : "Abonelik"} · yenilenir · {new Date(renewing.expires_at).toLocaleDateString("tr-TR")}
          </Text>
        ) : null}
        {status?.subscriptions.some((s) => s.status === "canceled" && Date.parse(s.expires_at) > Date.now()) ? (
          <Text style={type.small}>İptal edildi; erişim dönem sonuna kadar sürer.</Text>
        ) : null}
        <Button small kind="ghost" title="Aboneliği yönet" onPress={() => openManageSubscriptions()} />
        <Button small kind="ghost" title="Satın alımları geri yükle" onPress={() => void restorePurchases().then(async (m) => { notify(m); await load(); }).catch(() => notify("Geri yükleme tamamlanamadı."))} />
      </Card>

      {tier !== "bire_bir" ? (
        <Button title="Koçluk talebi oluştur  →" onPress={() => router.push("/bire-bir-talep")} />
      ) : (
        <Card accent>
          <Text style={type.h3}>Koç ataması</Text>
          {profile?.coach_id ? (
            <Text style={type.body}>Koçun atandı. Program önerilerin önce koçunun onayına gider.</Text>
          ) : (
            <Text style={type.body}>
              Ekibimiz sana koç atıyor{status?.coachRequest?.status === "waiting" ? " (sıradasın)" : ""}. Atama olana kadar Çita+ özelliklerin açık.
            </Text>
          )}
        </Card>
      )}

      <Text style={[type.h2, { marginTop: space(4) }]}>Görüşmeler</Text>
      {sessions.length === 0 ? <Card><Text style={type.small}>Koçun paylaştığı haftalık görüşmeler burada görünür.</Text></Card> : null}
      {sessions.map((s) => (
        <Card key={s.id}>
          <Text style={type.h3}>{s.week_no}. hafta · {s.meeting_date}</Text>
          {s.main_focus ? <Text style={type.body}>Odak: {s.main_focus}</Text> : null}
          {s.coach_feedback ? <Text style={type.small}>{s.coach_feedback}</Text> : null}
        </Card>
      ))}

    </ScrollView>
  );
}
