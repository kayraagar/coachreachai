/**
 * Yapay zekâ yanıtını bildirme: yanlış, uygunsuz, zararlı ya da diğer.
 * Kayıt ai_reports tablosuna düşer (öğrenci yalnızca kendi mesajını bildirebilir).
 */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { haptic } from "@/components/motion";
import { Chip, Row } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { colors, fonts, space } from "@/lib/theme";

const REASONS: [string, string][] = [["yanlis", "Yanlış"], ["uygunsuz", "Uygunsuz"], ["zararli", "Zararlı"], ["diger", "Diğer"]];

export function ReportAnswer({ chatMessageId, photoRequestId }: { chatMessageId?: string; photoRequestId?: string }) {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  if (!session) return null;
  if (state === "sent") return <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>Bildirimin alındı, teşekkürler.</Text>;
  const send = async (reason: string) => {
    haptic("tap");
    const { error } = await supabase.from("ai_reports").insert({
      user_id: session.user.id,
      chat_message_id: chatMessageId ?? null,
      photo_request_id: photoRequestId ?? null,
      reason,
    });
    setState(error ? "error" : "sent");
  };
  return (
    <View style={{ marginTop: 4 }}>
      {open ? (
        <Row style={{ marginTop: space(1) }}>
          {REASONS.map(([v, l]) => <Chip key={v} label={l} onPress={() => send(v)} />)}
        </Row>
      ) : (
        <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Yanıtı bildir">
          <Text style={{ color: colors.muted, fontFamily: fonts.semibold, fontSize: 11.5 }}>⚑ Bildir</Text>
        </Pressable>
      )}
      {state === "error" ? <Text style={{ color: colors.danger, fontSize: 11.5 }}>Gönderilemedi, tekrar dene.</Text> : null}
    </View>
  );
}
