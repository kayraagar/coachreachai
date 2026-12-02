/**
 * Program değişikliği kartı: etkilenen görevler tek bakışta okunur bir liste.
 * ＋ eklenecek · − kaldırılacak · ↻ değişecek (yalnızca değişen kısım, eski hâli üstü çizili).
 * Onay sunucuda atomik uygulanır (ücretsiz/Çita+) ya da koç kuyruğuna gider
 * (Bire Bir). Durum ve uygulanan son hâl gösterilir.
 */
import { useCallback, useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { addDays, describeOps, istanbulDate, PROPOSAL_STATUS_LABEL, weekdayName as dayName, type PlanOp, type ProposalStatus } from "@cita/core";
import { supabase } from "@/lib/supabase";
import { colors, fonts, radius, space, type } from "@/lib/theme";
import { MascotAvatar } from "./Mascot";
import { Appear, haptic, Pop } from "./motion";
import { Button, Card, Row } from "./ui";

type Proposal = {
  id: string;
  summary: string;
  status: ProposalStatus;
  ops: PlanOp[];
  applied_ops: PlanOp[] | null;
  coach_note: string;
  conflict: string | null;
  source: string;
};
type Task = { date: string; title: string; minutes: number | null };

const STATUS_TONE: Record<ProposalStatus, { fg: string; bg: string; icon: string }> = {
  pending_student: { fg: colors.orangeSoft, bg: "rgba(255,122,26,0.16)", icon: "●" },
  pending_coach: { fg: colors.violet, bg: "rgba(139,108,255,0.18)", icon: "◷" },
  applied: { fg: colors.success, bg: "rgba(60,214,143,0.16)", icon: "✓" },
  declined: { fg: colors.muted, bg: "rgba(140,154,180,0.14)", icon: "✕" },
  stale: { fg: colors.warning, bg: "rgba(255,193,69,0.14)", icon: "!" },
  cancelled: { fg: colors.muted, bg: "rgba(140,154,180,0.14)", icon: "✕" },
};

const KIND = {
  Eklenecek: { sign: "＋", fg: colors.success, bg: "rgba(60,214,143,0.16)" },
  Kaldırılacak: { sign: "−", fg: colors.danger, bg: "rgba(255,90,106,0.16)" },
  Değişecek: { sign: "↻", fg: colors.orangeSoft, bg: "rgba(255,122,26,0.16)" },
} as const;

/** Bugün/yarın için gün adı yerine göreli ifade. */
function weekdayName(d: string) {
  const today = istanbulDate();
  if (d === today) return "Bugün";
  if (d === addDays(today, 1)) return "Yarın";
  return dayName(d);
}

const old = { textDecorationLine: "line-through" as const, color: colors.muted };

function Pill({ text, fg, bg }: { text: string; fg: string; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: fg, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.3 }}>{text}</Text>
    </View>
  );
}

function ChangeRow({ kind, before, after }: { kind: keyof typeof KIND; before: Task | null; after: Task | null }) {
  const k = KIND[kind];
  const t = (after ?? before)!;
  const dayChanged = before && after && before.date !== after.date;
  const titleChanged = before && after && before.title !== after.title;
  const minChanged = before && after && (before.minutes ?? null) !== (after.minutes ?? null);
  return (
    <View style={{ flexDirection: "row", gap: space(3), alignItems: "flex-start", paddingVertical: space(2) }}>
      <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: k.bg, alignItems: "center", justifyContent: "center", marginTop: 1 }}>
        <Text style={{ color: k.fg, fontFamily: fonts.extrabold, fontSize: 14 }}>{k.sign}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontFamily: fonts.semibold, fontSize: 14 }, kind === "Kaldırılacak" && old]} numberOfLines={2}>
          {titleChanged ? (
            <>
              <Text style={old}>{before!.title}</Text>
              <Text style={{ color: colors.muted }}>  →  </Text>
              {after!.title}
            </>
          ) : (
            t.title
          )}
        </Text>
        <Text style={[type.small, { marginTop: 2 }]}>
          {dayChanged ? (
            <>
              <Text style={old}>{weekdayName(before!.date)}</Text>
              {"  →  "}
              <Text style={{ color: colors.text }}>{weekdayName(after!.date)}</Text>
            </>
          ) : (
            weekdayName(t.date)
          )}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", minWidth: 54 }}>
        {minChanged ? (
          <>
            <Text style={[type.small, old]}>{before!.minutes ?? "—"} dk</Text>
            <Text style={{ color: k.fg, fontFamily: fonts.bold, fontSize: 14 }}>{after!.minutes ?? "—"} dk</Text>
          </>
        ) : t.minutes ? (
          <Text style={[{ fontFamily: fonts.bold, fontSize: 14, color: kind === "Kaldırılacak" ? colors.muted : k.fg }, kind === "Kaldırılacak" && old]}>{t.minutes} dk</Text>
        ) : null}
      </View>
    </View>
  );
}

function Note({ icon, children, tone = colors.muted }: { icon: string; children: string; tone?: string }) {
  return (
    <Row style={{ flexWrap: "nowrap", alignItems: "flex-start", marginTop: space(2) }}>
      <Text style={{ color: tone, fontSize: 13 }}>{icon}</Text>
      <Text style={[type.small, { flex: 1 }]}>{children}</Text>
    </Row>
  );
}

export function ProposalCard({ proposalId, onChanged }: { proposalId: string; onChanged?: () => void }) {
  const [p, setP] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("plan_proposals")
      .select("id, summary, status, ops, applied_ops, coach_note, conflict, source")
      .eq("id", proposalId)
      .maybeSingle();
    setP(data as Proposal | null);
  }, [proposalId]);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel(`proposal-${proposalId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "plan_proposals", filter: `id=eq.${proposalId}` }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [proposalId, load]);

  if (!p) return null;
  const decide = async (approve: boolean) => {
    setBusy(approve ? "approve" : "decline");
    const { error } = await supabase.rpc("cita_student_decide", { p_proposal: p.id, p_approve: approve });
    setBusy(null);
    if (error) Alert.alert("Çita", "Karar kaydedilemedi, tekrar dene. (Tekrar denemek güvenli.)");
    else if (approve) haptic("success");
    await load();
    onChanged?.();
  };

  const ops = p.status === "applied" && p.applied_ops ? p.applied_ops : p.ops;
  const rows = describeOps(ops);
  const delta = rows.reduce((s, r) => s + (r.after?.minutes ?? 0) - (r.before?.minutes ?? 0), 0);
  const tone = STATUS_TONE[p.status];
  const done = p.status === "applied";
  const inactive = p.status === "declined" || p.status === "cancelled" || p.status === "stale";

  return (
    <Card accent={p.status === "pending_student"} style={{ marginTop: space(1), opacity: inactive ? 0.7 : 1 }}>
      <Row style={{ flexWrap: "nowrap", marginBottom: space(2) }}>
        <MascotAvatar size={30} pose={done ? "kutluyor" : "fikir"} />
        <Text style={[type.label, { flex: 1 }]}>Program önerisi</Text>
        <Pill text={`${tone.icon}  ${PROPOSAL_STATUS_LABEL[p.status]}`} fg={tone.fg} bg={tone.bg} />
      </Row>

      <Text style={[type.h3, { fontSize: 17 }]}>{p.summary}</Text>
      <Row style={{ marginTop: space(1.5), marginBottom: space(1) }}>
        <Pill text={`${rows.length} değişiklik`} fg={colors.text} bg="rgba(255,255,255,0.07)" />
        {delta !== 0 ? (
          <Pill text={delta > 0 ? `+${delta} dk çalışma` : `${Math.abs(delta)} dk daha az`} fg={delta > 0 ? colors.orangeSoft : colors.cyan} bg={delta > 0 ? "rgba(255,122,26,0.14)" : "rgba(63,216,255,0.12)"} />
        ) : null}
      </Row>

      <View style={{ borderTopWidth: 1, borderColor: colors.line, marginTop: space(1) }}>
        {rows.map((r, i) => (
          <Appear key={i} delay={80 + i * 70} from={8}>
            <View style={i > 0 ? { borderTopWidth: 1, borderColor: "rgba(140,170,230,0.08)" } : null}>
              <ChangeRow kind={r.kind as keyof typeof KIND} before={r.before} after={r.after} />
            </View>
          </Appear>
        ))}
      </View>

      {p.coach_note ? (
        <View style={{ marginTop: space(2), borderLeftWidth: 3, borderColor: colors.violet, paddingLeft: space(3), paddingVertical: space(1) }}>
          <Text style={[type.label, { color: colors.violet }]}>Koç notu</Text>
          <Text style={[type.body, { fontSize: 14, marginTop: 2 }]}>{p.coach_note}</Text>
        </View>
      ) : null}
      {p.status === "pending_coach" ? <Note icon="◷" tone={colors.violet}>Koçun onaylayana kadar mevcut programın geçerli.</Note> : null}
      {p.status === "stale" ? <Note icon="!" tone={colors.warning}>Program bu arada değiştiği için uygulanmadı; hiçbir şey değişmedi. Çita'dan yeni öneri iste.</Note> : null}

      {done ? (
        <Pop>
          <View style={{ marginTop: space(3), flexDirection: "row", alignItems: "center", gap: space(2), backgroundColor: "rgba(60,214,143,0.12)", borderRadius: radius.sm, padding: space(2.5) }}>
            <Text style={{ color: colors.success, fontFamily: fonts.extrabold }}>✓</Text>
            <Text style={{ color: colors.success, fontFamily: fonts.semibold, fontSize: 13 }}>Programına işlendi</Text>
          </View>
        </Pop>
      ) : null}

      {p.status === "pending_student" ? (
        <Row style={{ marginTop: space(2), flexWrap: "nowrap" }}>
          <View style={{ flex: 1 }}>
            <Button small title="Onayla" loading={busy === "approve"} disabled={busy === "decline"} onPress={() => decide(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button small kind="ghost" title="Vazgeç" loading={busy === "decline"} disabled={busy === "approve"} onPress={() => decide(false)} />
          </View>
        </Row>
      ) : null}
    </Card>
  );
}
