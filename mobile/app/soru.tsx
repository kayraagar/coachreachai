/**
 * 'Çita'ya sor': anlamadığın sorunun fotoğrafını gönder, önce ipucu, istersen tam çözüm.
 * Ana sayfadaki butondan alttan yaylanarak açılır. Hak sayımı ve tekrar deneme
 * güvenliği Koç sohbetiyle aynı (usePhotoAsk).
 */
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { LiveMascot } from "@/components/LiveMascot";
import { ND, Pop, Appear, usePress } from "@/components/motion";
import { PhotoCard, type PhotoRequestView } from "@/components/PhotoCard";
import { CitaBubble } from "@/components/Chat";
import { AiConsentCard, useAiConsent } from "@/components/AiConsent";
import { TypingDots } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { usePhotoAsk } from "@/lib/photoAsk";
import { colors, fonts, glow, gradients, radius, space, type } from "@/lib/theme";

function Icon({ kind, color }: { kind: "camera" | "gallery"; color: string }) {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24">
      {kind === "camera" ? (
        <>
          <Rect x="3" y="7" width="18" height="13" rx="3.5" stroke={color} strokeWidth={2} fill="none" />
          <Path d="M8.5 7l1.4-2.4h4.2L15.5 7" stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
          <Circle cx="12" cy="13.5" r="3.4" stroke={color} strokeWidth={2} fill="none" />
        </>
      ) : (
        <>
          <Rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke={color} strokeWidth={2} fill="none" />
          <Circle cx="9" cy="10" r="1.8" stroke={color} strokeWidth={2} fill="none" />
          <Path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

function Tile({ kind, title, sub, primary, disabled, onPress }: { kind: "camera" | "gallery"; title: string; sub: string; primary?: boolean; disabled?: boolean; onPress: () => void }) {
  const { pressed, onPressIn, onPressOut } = usePress(disabled ? null : "tap");
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] });
  return (
    <Pressable style={{ flex: 1 }} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled} accessibilityRole="button" accessibilityLabel={title}>
      <Animated.View style={[{ transform: [{ scale }], opacity: disabled ? 0.5 : 1, borderRadius: radius.lg }, primary && !disabled ? glow(colors.orange, 16, 0.45, 6) : null]}>
        <LinearGradient
          colors={primary ? gradients.primary : ["rgba(48,72,124,0.85)", "rgba(24,38,72,0.85)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: radius.lg, padding: space(4), alignItems: "center", gap: space(2), borderWidth: primary ? 0 : 1, borderColor: colors.lineHi, minHeight: 130, justifyContent: "center" }}
        >
          <Icon kind={kind} color={primary ? colors.orangeInk : colors.text} />
          <Text style={{ color: primary ? colors.orangeInk : colors.text, fontFamily: fonts.bold, fontSize: 16 }}>{title}</Text>
          <Text style={{ color: primary ? "rgba(43,19,0,0.7)" : colors.muted, fontSize: 12, textAlign: "center" }}>{sub}</Text>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

/** Kalan hak halkası: dolu daireler = kalan hak. */
function QuotaDots({ remaining, limit }: { remaining: number; limit: number }) {
  const shown = Math.min(limit, 15);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, justifyContent: "center", maxWidth: 220 }}>
      {Array.from({ length: shown }, (_, i) => (
        <Pop key={i} delay={200 + i * 40}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < remaining ? colors.orangeSoft : "rgba(255,255,255,0.12)" }} />
        </Pop>
      ))}
    </View>
  );
}

export default function Soru() {
  const { tier } = useAuth();
  const { quota, remaining, sending, ask, loadQuota } = usePhotoAsk();
  const [results, setResults] = useState<PhotoRequestView[]>([]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const sheet = useRef(new Animated.Value(0)).current;
  const consent = useAiConsent();

  useEffect(() => {
    void loadQuota();
    Animated.spring(sheet, { toValue: 1, friction: 7, tension: 60, useNativeDriver: ND }).start();
  }, [loadQuota, sheet]);

  const go = async (camera: boolean) => {
    const r = await ask(camera);
    if (r) {
      setResults((prev) => [...prev, r]);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  const out = remaining === 0;
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: sheet.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: sheet.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
      }}
    >
      <ScrollView ref={scroll} contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginTop: space(2) }}>
          <Pop>
            <LiveMascot size={150} pose={sending ? "dusunuyorTam" : results.length ? "fikir" : "dusunuyor"} halo />
          </Pop>
          <Appear delay={120}>
            <Text style={[type.h1, { textAlign: "center", marginTop: space(3) }]}>Hangi soruda takıldın?</Text>
          </Appear>
          <Appear delay={200}>
            <Text style={[type.body, { textAlign: "center", color: colors.muted, marginTop: space(1) }]}>
              Fotoğrafını gönder; önce ipucu vereyim, istersen tam çözümü birlikte açalım.
            </Text>
          </Appear>
          <Appear delay={280} style={{ marginTop: space(4), alignItems: "center", gap: space(2) }}>
            {quota && remaining !== null ? (
              <>
                <QuotaDots remaining={remaining} limit={quota.limit} />
                <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, fontSize: 13 }}>
                  {quota.period === "total" ? `${remaining}/${quota.limit} ücretsiz soru hakkın kaldı` : `Bugün ${remaining}/${quota.limit} soru hakkın var`}
                </Text>
              </>
            ) : (
              <TypingDots />
            )}
          </Appear>
        </View>

        {consent.allowed === false ? (
          <View style={{ marginTop: space(5) }}>
            <AiConsentCard onGrant={consent.grant} compact />
          </View>
        ) : (
          <Appear delay={340} style={{ flexDirection: "row", gap: space(3), marginTop: space(5) }}>
            <Tile kind="camera" title="Fotoğraf çek" sub="Soruyu düz ve aydınlık çek" primary disabled={sending || out || consent.allowed === null} onPress={() => go(true)} />
            <Tile kind="gallery" title="Galeriden seç" sub="Daha önce çektiğin soru" disabled={sending || out || consent.allowed === null} onPress={() => go(false)} />
          </Appear>
        )}

        {out ? (
          <Appear delay={100}>
            <Pressable onPress={() => router.push("/uyelik")} style={{ marginTop: space(3) }}>
              <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold, textAlign: "center" }}>
                {quota?.period === "total" ? "Ücretsiz soru hakların bitti" : "Bugünkü hakların bitti"} · Çita+ ile günde 10 soru →
              </Text>
            </Pressable>
          </Appear>
        ) : null}

        {!results.length && !sending ? (
          <Appear delay={420} style={{ marginTop: space(5), gap: space(2) }}>
            {[
              "Kadrajda tek soru olsun",
              "Gölge ve parlama olmasın",
              quota?.refundsLeft !== undefined
                ? quota.refundsLeft > 0
                  ? `Okunamazsa hakkın iade edilir (${quota.period === "total" ? "kalan" : "bugün kalan"} ${quota.refundsLeft} iade)`
                  : "İade hakkın doldu: okunamayan fotoğraf da hak düşürür"
                : "Okunamazsa hakkın iade edilir",
            ].map((t) => (
              <View key={t} style={{ flexDirection: "row", gap: space(2), alignItems: "center" }}>
                <Text style={{ color: colors.success, fontFamily: fonts.extrabold }}>✓</Text>
                <Text style={type.small}>{t}</Text>
              </View>
            ))}
          </Appear>
        ) : null}

        <View style={{ marginTop: space(5) }}>
          {results.map((r) => (
            <Appear key={r.id}>
              <PhotoCard request={r} tier={tier} onUpsell={() => router.push("/uyelik")} />
            </Appear>
          ))}
          {sending ? (
            <CitaBubble pose="dusunuyor">
              <View style={{ flexDirection: "row", alignItems: "center", gap: space(2) }}>
                <TypingDots />
                <Text style={{ color: colors.muted, fontSize: 13 }}>Soruna bakıyorum</Text>
              </View>
            </CitaBubble>
          ) : null}
        </View>

        <Pressable onPress={() => router.push("/koc")} style={{ marginTop: space(3) }} hitSlop={8}>
          <Text style={{ color: colors.muted, textAlign: "center", fontSize: 13 }}>
            Fotoğrafsız mı? <Text style={{ color: colors.orangeSoft, fontFamily: fonts.semibold }}>Çita'ya yazarak sor →</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </Animated.View>
  );
}
