/**
 * Koç sekmesi: maskotla sohbet, bugünün görevleri, kaynak ve program
 * değişikliği kartları, fotoğraftan soru (kalan hak görünür).
 * Her mesaj/fotoğraf sabit bir anahtarla gider; ağ hatasında aynı anahtarla
 * tekrar denenir → çift mesaj ya da çift hak düşümü olmaz.
 */
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { istanbulDate } from "@cita/core";
import { LiveMascot } from "@/components/LiveMascot";
import { CitaBubble, Composer, ThinkingBubble, UserBubble } from "@/components/Chat";
import { Appear } from "@/components/motion";
import { ProposalCard } from "@/components/ProposalCard";
import { AiConsentCard, useAiConsent } from "@/components/AiConsent";
import { ReportAnswer } from "@/components/ReportAnswer";
import { PhotoCard, type PhotoRequestView } from "@/components/PhotoCard";
import { Card, CheckBox, Chip, ProgressBar, Row, Stagger, TestBadge, TypingDots } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { notify, usePhotoAsk } from "@/lib/photoAsk";
import { useAuth } from "@/lib/auth";
import { thisWeek, useWeek } from "@/lib/data";
import { colors, fonts, space, type } from "@/lib/theme";

type ResourceItem = { title: string; url: string | null; type?: string; level?: string; sourceName?: string; lastChecked?: string };
type MsgCard =
  | { type: "proposal"; proposalId: string }
  | { type: "resources"; source: "catalog" | "web"; provider: string; items: ResourceItem[] };
type Msg = { id: string; role: "user" | "assistant"; content: string; card: MsgCard | null; provider: string | null; pending?: boolean; failed?: boolean };
type Item = { kind: "msg"; msg: Msg } | { kind: "photo"; request: PhotoRequestView };
/** Ücretsizde toplam hak; ücretli paketlerde günlük (İstanbul gece yarısı yenilenir). limit null = sınırsız. */
type ChatQuota = { limit: number | null; used: number; period: "total" | "day"; tier: string };

/** Kalan Çita mesaj hakkı. Ücretsizde hep görünür; ücretli pakette son 5 mesajda belirir. */
function ChatQuotaBar({ quota }: { quota: ChatQuota | null }) {
  if (!quota || quota.limit === null) return null;
  const left = Math.max(0, quota.limit - quota.used);
  const daily = quota.period === "day";
  if (daily && left > 5) return null;
  const out = left === 0;
  const text = daily
    ? out ? "Bugünkü mesaj hakların bitti, gece yarısı yenilenir" : `Bugün ${left}/${quota.limit} mesaj hakkın kaldı`
    : out ? "Ücretsiz mesaj hakların bitti" : `Çita ile ${left}/${quota.limit} ücretsiz mesaj hakkın kaldı`;
  return (
    <Pressable
      onPress={daily ? undefined : () => router.push("/uyelik")}
      disabled={daily}
      accessibilityRole={daily ? "text" : "button"}
      style={{ marginHorizontal: space(4), marginBottom: space(2), paddingVertical: space(2), paddingHorizontal: space(3), borderRadius: 14, borderWidth: 1, borderColor: out ? "rgba(255,122,26,0.55)" : "rgba(140,170,230,0.18)", backgroundColor: out ? "rgba(255,122,26,0.12)" : "rgba(255,255,255,0.04)", flexDirection: "row", alignItems: "center", gap: space(2) }}
    >
      {!daily ? (
        <View style={{ flexDirection: "row", gap: 4 }}>
          {Array.from({ length: quota.limit }, (_, i) => (
            <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i < left ? colors.orangeSoft : "rgba(255,255,255,0.15)" }} />
          ))}
        </View>
      ) : null}
      <Text style={{ flex: 1, color: out ? colors.orangeSoft : colors.muted, fontSize: 12.5, fontFamily: fonts.semibold }}>{text}</Text>
      {!daily ? <Text style={{ color: colors.orangeSoft, fontSize: 12.5, fontFamily: fonts.bold }}>Çita+ →</Text> : null}
    </Pressable>
  );
}

const SUGGESTIONS = ["Bugün 30 dakikam var", "Neye çalışayım?", "Matematik için kaynak öner", "Cumartesi çalışamam"];

function hostOf(url: string | null) {
  if (!url) return "";
  const m = url.match(/^https?:\/\/([^/]+)/);
  return m ? m[1] : "";
}

function ResourcesCard({ card }: { card: Extract<MsgCard, { type: "resources" }> }) {
  return (
    <Card>
      {card.provider === "test" ? <TestBadge /> : null}
      <Text style={type.label}>{card.source === "catalog" ? "Ekibin onayladığı kaynaklar" : "Web araması sonuçları (katalogda uygun kaynak yok)"}</Text>
      {card.items.map((r, i) => (
        // Katalog önerilerinde öneri kaynağı gösterilmez; yalnızca web araması sonuçları tıklanır.
        <Pressable key={i} onPress={() => card.source === "web" && r.url && Linking.openURL(r.url)} disabled={card.source !== "web"} style={{ paddingVertical: space(1.5) }}>
          <Text style={[type.body, { color: card.source === "web" && r.url ? colors.orangeSoft : colors.text }]}>{r.title}</Text>
          <Text style={type.small}>
            {[r.type, r.level, card.source === "web" ? `web: ${hostOf(r.url)}` : null]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </Pressable>
      ))}
    </Card>
  );
}

export default function Koc() {
  const { profile, tier } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatQuota, setChatQuota] = useState<ChatQuota | null>(null);
  const consent = useAiConsent();
  const chatOut = !!chatQuota && chatQuota.limit !== null && chatQuota.used >= chatQuota.limit;
  const { quota, remaining, sending: photoSending, ask, loadQuota } = usePhotoAsk();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const week = useWeek(thisWeek());
  const today = istanbulDate();
  const todays = week.items.filter((i) => i.plan_date === today);

  useEffect(() => {
    (async () => {
      try {
        const r = await api<{ messages: Msg[]; quota?: ChatQuota }>("/api/cita/chat");
        setItems(r.messages.map((m) => ({ kind: "msg", msg: m })));
        if (r.quota) setChatQuota(r.quota);
      } catch {
        /* boş sohbet */
      } finally {
        setLoading(false);
      }
    })();
    void loadQuota();
  }, [loadQuota]);

  const toEnd = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);

  const send = async (raw: string, clientId = randomUUID()) => {
    const t = raw.trim();
    if (!t) return;
    if (chatOut) {
      if (chatQuota?.period === "total") router.push("/uyelik");
      else notify("Bugünkü mesaj hakların bitti; İstanbul saatiyle gece yarısı yenilenir.");
      return;
    }
    setText("");
    setSending(true);
    setItems((prev) => [
      ...prev.filter((p) => !(p.kind === "msg" && p.msg.id === clientId)),
      { kind: "msg", msg: { id: clientId, role: "user", content: t, card: null, provider: null, pending: true } },
    ]);
    toEnd();
    try {
      const r = await api<{ userMessageId: string; reply: Msg; quota?: ChatQuota }>("/api/cita/chat", { body: { clientId, text: t } });
      if (r.quota) setChatQuota(r.quota);
      setItems((prev) => [
        ...prev.map((p) => (p.kind === "msg" && p.msg.id === clientId ? { kind: "msg" as const, msg: { ...p.msg, pending: false } } : p)),
        { kind: "msg", msg: r.reply },
      ]);
      void week.reload();
    } catch (e) {
      setItems((prev) => prev.map((p) => (p.kind === "msg" && p.msg.id === clientId ? { kind: "msg" as const, msg: { ...p.msg, pending: false, failed: true } } : p)));
      if (e instanceof ApiError && e.code === "ai_consent_required") {
        consent.setAllowed(false);
        setItems((prev) => prev.filter((p) => !(p.kind === "msg" && p.msg.id === clientId)));
        setText(t);
        return;
      }
      if (e instanceof ApiError && e.code === "chat_limit") {
        // Ücretli pakette yönlendirme yok; hak gece yarısı yenilenir.
        setChatQuota((q) => (q && q.limit !== null ? { ...q, used: q.limit } : q));
        // Hak yokken gönderilen mesaj sohbetten kaldırılır; metin kutuya geri döner.
        setItems((prev) => prev.filter((p) => !(p.kind === "msg" && p.msg.id === clientId)));
        setText(t);
      }
      if (e instanceof ApiError && e.status !== 0) notify(e.message);
    } finally {
      setSending(false);
      toEnd();
    }
  };

  const photo = async (camera: boolean) => {
    const request = await ask(camera);
    if (request) {
      setItems((prev) => [...prev, { kind: "photo", request }]);
      toEnd();
    }
  };


  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "transparent" }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: space(4), paddingBottom: space(6) }}
        // Öneri/kaynak kartları sonradan yüklenip büyür; sohbet sonu görünür kalsın.
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        <Appear>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
            <LiveMascot size={64} pose={todays.length && todays.every((t) => t.completed) ? "kutluyor" : "hazir"} />
            <View style={{ flex: 1 }}>
              <Text style={type.h2}>Selam{profile?.full_name ? ` ${profile.full_name.split(" ")[0]}` : ""}! 👋</Text>
              <Text style={[type.small, { marginTop: 2 }]}>
                Bugün {todays.filter((t) => !t.completed).length} görev kaldı · {remaining === null || !quota ? "…" : `${remaining}/${quota.limit}`} {quota?.period === "total" ? "soru hakkı" : "foto hakkı"}
              </Text>
              {todays.length ? (
                <View style={{ marginTop: space(2) }}>
                  <ProgressBar value={todays.filter((t) => t.completed).length / todays.length} color="success" height={8} />
                </View>
              ) : null}
            </View>
          </Card>
        </Appear>

        {todays.length ? (
          <Appear delay={80}>
            <Card>
              <Text style={[type.label, { marginBottom: space(2) }]}>Bugünün görevleri</Text>
              {todays.map((t) => (
                <Row key={t.id} style={{ paddingVertical: space(1.25), flexWrap: "nowrap" }}>
                  <CheckBox checked={t.completed} size={22} />
                  <Text style={[type.body, { flex: 1 }, t.completed && { color: colors.muted, textDecorationLine: "line-through" }]}>{t.title}</Text>
                  {t.planned_minutes ? <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 13 }}>{t.planned_minutes} dk</Text> : null}
                </Row>
              ))}
              <Pressable onPress={() => router.push("/program")} hitSlop={8}>
                <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, marginTop: space(2) }}>Programa git →</Text>
              </Pressable>
            </Card>
          </Appear>
        ) : null}

        {loading ? <TypingDots style={{ alignSelf: "center", marginVertical: space(4) }} /> : null}
        {items.map((it, i) =>
          it.kind === "photo" ? (
            <PhotoCard key={`p${i}`} request={it.request} tier={tier} onUpsell={() => router.push("/plus")} />
          ) : it.msg.role === "user" ? (
            <UserBubble
              key={it.msg.id}
              text={it.msg.content}
              pending={it.msg.pending}
              failed={it.msg.failed}
              onPress={it.msg.failed ? () => send(it.msg.content, it.msg.id) : undefined}
            />
          ) : (
            <View key={it.msg.id}>
              <CitaBubble>
                {it.msg.provider === "test" ? <TestBadge /> : null}
                <Text style={type.body}>{it.msg.content}</Text>
                {it.msg.provider && it.msg.provider !== "test" ? <ReportAnswer chatMessageId={it.msg.id} /> : null}
              </CitaBubble>
              {it.msg.card?.type === "proposal" ? <ProposalCard proposalId={it.msg.card.proposalId} onChanged={week.reload} /> : null}
              {it.msg.card?.type === "resources" ? <ResourcesCard card={it.msg.card} /> : null}
            </View>
          )
        )}
        {sending ? <ThinkingBubble /> : null}
        {consent.allowed === false ? <AiConsentCard onGrant={consent.grant} /> : null}
        {!items.length && !loading && consent.allowed !== false ? (
          <View>
            <CitaBubble>
              <Text style={type.body}>Ne yapmak istersin? Aşağıdan birini seç ya da kendin yaz.</Text>
            </CitaBubble>
            <Row style={{ marginLeft: space(10) }}>
              <Stagger start={150} step={70}>
                {SUGGESTIONS.map((s) => (
                  <Chip key={s} label={s} onPress={() => send(s)} />
                ))}
              </Stagger>
            </Row>
          </View>
        ) : null}
      </ScrollView>

      <ChatQuotaBar quota={chatQuota} />
      {consent.allowed === false ? null : <Composer
        value={text}
        onChangeText={setText}
        onSend={() => send(text)}
        onCamera={() => photo(true)}
        onCameraLong={() => photo(false)}
        busy={sending || photoSending}
        placeholder={chatOut ? (chatQuota?.period === "total" ? "Mesaj hakların bitti, Çita+ ile devam et" : "Yarın yeniden yazabilirsin") : "Çita'ya yaz…"}
      />}
    </KeyboardAvoidingView>
  );
}
