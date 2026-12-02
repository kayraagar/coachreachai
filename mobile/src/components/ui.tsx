/**
 * Çita UI temel parçaları (v2). Dışa açılan adlar ve proplar v1 ile aynıdır;
 * ekranlar değişmeden yeni görünüme geçer.
 * - Button: Duolingo tarzı basılabilir buton (alt dudak, yaylı basış, titreşim)
 * - Card: cam yüzey + parlak gradyan kenar + yumuşak gölge
 * - Chip: seçilince zıplar, seçili hâli parlar
 * - Field: odaklanınca kenarı turuncu parlar
 * - Screen: sıralı giriş animasyonu (her doğrudan çocuk 55 ms arayla)
 */
import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator, Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Appear, haptic, ND, Pop, useAnimatedValue, usePress } from "./motion";
import { colors, fonts, glow, gradients, radius, shadow, space, type } from "@/lib/theme";
import { LiveMascot } from "./LiveMascot";

const webGlass = Platform.OS === "web" ? ({ backdropFilter: "blur(16px)" } as ViewStyle) : null;

export function Stagger({ children, step = 55, start = 0 }: { children: ReactNode; step?: number; start?: number }) {
  let i = 0;
  return (
    <>
      {Children.map(children, (c) => {
        if (!isValidElement(c)) return c;
        const delay = start + Math.min(i++, 10) * step;
        return <Appear delay={delay}>{c}</Appear>;
      })}
    </>
  );
}

export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const inner = (
    <View style={[{ flex: 1 }, padded && { paddingHorizontal: space(4), paddingTop: space(3) }]}>
      <Stagger>{children}</Stagger>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }} edges={["left", "right"]}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: space(12) }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={[type.h1, { marginBottom: space(2) }]}>{children}</Text>;
}
export function H2({ children }: { children: ReactNode }) {
  return <Text style={[type.h2, { marginTop: space(5), marginBottom: space(2) }]}>{children}</Text>;
}
export function P({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={muted ? type.small : type.body}>{children}</Text>;
}

const PADDING_KEYS = ["padding", "paddingVertical", "paddingHorizontal", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "gap", "alignItems", "justifyContent", "flexDirection"] as const;

/** glass=false: web'de arka plan bulanıklığı (backdrop-filter) kapalı; boyu değişen/çok sayıda kart için (bulanık iz bırakmaz). */
export function Card({ children, style, accent, glass = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; accent?: boolean; glass?: boolean }) {
  // Dış stil (boşluk, flex, opaklık) kenara; iç düzen (padding, hizalama) yüzeye.
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) ((PADDING_KEYS as readonly string[]).includes(k) ? inner : outer)[k] = v;
  return (
    <View style={[styles.cardOuter, accent ? glow(colors.orange, 18, 0.28, 6) : shadow.card, outer as ViewStyle]}>
      <LinearGradient
        colors={accent ? [colors.orangeHi, "rgba(255,122,26,0.15)", colors.violet] : gradients.border}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cardBorder}
      >
        <LinearGradient colors={gradients.card} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={[styles.cardFace, glass ? webGlass : null, inner as ViewStyle]}>
          {children}
        </LinearGradient>
      </LinearGradient>
    </View>
  );
}

type ButtonKind = "primary" | "secondary" | "ghost" | "danger";
const BUTTON: Record<ButtonKind, { face: readonly [string, string, ...string[]]; lip: string; fg: string; glowColor?: string }> = {
  primary: { face: gradients.primary, lip: colors.orangeLip, fg: colors.orangeInk, glowColor: colors.orange },
  secondary: { face: ["#2A3F6E", "#1E3058"], lip: "#0B152C", fg: colors.text },
  ghost: { face: ["rgba(255,255,255,0.03)", "rgba(255,255,255,0.03)"], lip: "transparent", fg: colors.text },
  danger: { face: ["#FF7482", colors.danger], lip: colors.dangerLip, fg: "#2A0006", glowColor: colors.danger },
};

export function Button({
  title, onPress, kind = "primary", disabled, loading, small,
}: {
  title: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; loading?: boolean; small?: boolean;
}) {
  const inactive = disabled || loading;
  const { pressed, onPressIn, onPressOut } = usePress(inactive ? null : "tap");
  const b = BUTTON[kind];
  const lip = kind === "ghost" ? 0 : small ? 3 : 5;
  const translateY = pressed.interpolate({ inputRange: [0, 1], outputRange: [0, lip] });
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, kind === "ghost" ? 0.96 : 0.99] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={inactive}
      style={[{ marginVertical: space(1.25) }, disabled && { opacity: 0.4 }]}
    >
      <View style={[{ borderRadius: radius.pill, backgroundColor: b.lip, paddingBottom: lip }, !disabled && b.glowColor ? glow(b.glowColor, 14, 0.4, 6) : null]}>
        <Animated.View style={{ transform: [{ translateY }, { scale }] }}>
          <LinearGradient
            colors={b.face}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.button,
              small && { paddingVertical: space(2.5), paddingHorizontal: space(4) },
              kind === "ghost" && { borderWidth: 1.5, borderColor: colors.lineHi },
              kind === "secondary" && { borderWidth: 1, borderColor: colors.lineHi },
            ]}
          >
            {kind === "primary" || kind === "danger" ? (
              <LinearGradient colors={["rgba(255,255,255,0.32)", "rgba(255,255,255,0)"]} style={styles.shine} pointerEvents="none" />
            ) : null}
            {loading ? (
              <ActivityIndicator color={b.fg} />
            ) : (
              <Text style={[styles.buttonText, { color: b.fg }, small && { fontSize: 14 }]}>{title}</Text>
            )}
          </LinearGradient>
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, badge }: { label: string; selected?: boolean; onPress?: () => void; badge?: number }) {
  const { pressed, onPressIn, onPressOut } = usePress(onPress ? "select" : null);
  const bounce = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    bounce.setValue(0.85);
    Animated.spring(bounce, { toValue: 1, friction: 3.5, tension: 260, useNativeDriver: ND }).start();
  }, [selected, bounce]);
  const scale = Animated.multiply(bounce, pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] }));
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityState={{ selected }}>
      <Animated.View style={[{ transform: [{ scale }], borderRadius: radius.pill }, selected && glow(colors.orange, 12, 0.45, 4)]}>
        <LinearGradient
          colors={selected ? gradients.primary : ["rgba(40,62,110,0.7)", "rgba(22,36,68,0.7)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.chip, selected && { borderColor: "rgba(255,200,150,0.6)" }]}
        >
          <Text style={{ color: selected ? colors.orangeInk : colors.text, fontFamily: fonts.semibold, fontSize: 14 }}>{label}</Text>
        </LinearGradient>
        {badge ? (
          <Pop key={badge} style={styles.badgeWrap}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          </Pop>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, onFocus, onBlur, ...rest } = props;
  const [focused, setFocused] = useState(false);
  const f = useAnimatedValue(focused ? 1 : 0, 220);
  const borderColor = f.interpolate({ inputRange: [0, 1], outputRange: [colors.line, colors.orange] });
  return (
    <View style={{ marginBottom: space(3) }}>
      {label ? <Text style={[type.label, { marginBottom: space(1.5) }]}>{label}</Text> : null}
      <Animated.View style={[styles.inputWrap, { borderColor }, focused && glow(colors.orange, 12, 0.3, 0)]}>
        <TextInput
          placeholderTextColor={colors.muted}
          style={[styles.input, Platform.OS === "web" && ({ outlineStyle: "none" } as object), style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
      </Animated.View>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space(2), flexWrap: "wrap" }, style]}>{children}</View>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (children) haptic("warn");
  }, [children]);
  if (!children) return null;
  return (
    <Appear from={-6}>
      <View style={styles.error}>
        <Text style={{ color: colors.danger, fontWeight: "600" }}>{children}</Text>
      </View>
    </Appear>
  );
}

/** Test sağlayıcısından gelen içerik gerçek analiz gibi sunulmaz. */
export function TestBadge({ label = "TEST SAĞLAYICI" }: { label?: string }) {
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: "rgba(179,136,255,0.18)", borderWidth: 1, borderColor: "rgba(179,136,255,0.5)", borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 6 }}>
      <Text style={{ color: colors.test, fontSize: 10, fontFamily: fonts.bold, letterSpacing: 0.8 }}>{label}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" }}>
      <LiveMascot size={120} pose="kosuyor" bounce />
      <TypingDots style={{ marginTop: space(4) }} />
    </View>
  );
}

/** Üç zıplayan nokta: "Çita düşünüyor…" */
export function TypingDots({ style, color = colors.orangeSoft }: { style?: StyleProp<ViewStyle>; color?: string }) {
  const dots = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(d, { toValue: 1, duration: 260, useNativeDriver: ND }),
          Animated.timing(d, { toValue: 0, duration: 260, useNativeDriver: ND }),
          Animated.delay((2 - i) * 140 + 200),
        ])
      )
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={[{ flexDirection: "row", gap: 6, alignItems: "center", height: 16 }, style]}>
      {dots.map((d, i) => (
        <Animated.View
          key={i}
          style={{
            width: 8, height: 8, borderRadius: 4, backgroundColor: color,
            opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
            transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }],
          }}
        />
      ))}
    </View>
  );
}

/** Animasyonlu ilerleme çubuğu (0..1). */
export function ProgressBar({ value, color = "orange", height = 10 }: { value: number; color?: "orange" | "success" | "ai"; height?: number }) {
  const v = useAnimatedValue(Math.max(0, Math.min(1, value)), 900);
  const width = v.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  const g = color === "success" ? gradients.success : color === "ai" ? gradients.ai : gradients.primary;
  return (
    <View style={{ height, backgroundColor: "rgba(0,0,0,0.35)", borderRadius: radius.pill, overflow: "hidden", borderWidth: 1, borderColor: colors.line }}>
      <Animated.View style={{ width, height: "100%" }}>
        <LinearGradient colors={g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: radius.pill }}>
          <View style={{ height: Math.max(2, height / 3), marginHorizontal: 4, marginTop: 1, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.35)" }} />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

/** Görev onay kutusu: işaretlenince zıplar, etrafına kıvılcım saçar. */
export function CheckBox({ checked, onPress, size = 26 }: { checked: boolean; onPress?: () => void; size?: number }) {
  const s = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const prev = useRef(checked);
  useEffect(() => {
    if (checked && !prev.current) {
      haptic("success");
      s.setValue(0.6);
      burst.setValue(0);
      Animated.parallel([
        Animated.spring(s, { toValue: 1, friction: 3, tension: 200, useNativeDriver: ND }),
        Animated.timing(burst, { toValue: 1, duration: 520, useNativeDriver: ND }),
      ]).start();
    }
    prev.current = checked;
  }, [checked, s, burst]);
  const box = (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute", width: 5, height: 5, borderRadius: 3,
              backgroundColor: i % 2 ? colors.orangeSoft : colors.success,
              opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * size * 0.95] }) },
                { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * size * 0.95] }) },
              ],
            }}
          />
        );
      })}
      <Animated.View style={{ transform: [{ scale: s }] }}>
        {checked ? (
          <LinearGradient colors={gradients.success} style={[styles.check, { width: size, height: size }, glow(colors.success, 8, 0.5, 0)]}>
            <Text style={{ color: "#06351F", fontFamily: fonts.extrabold, fontSize: size * 0.55, marginTop: -1 }}>✓</Text>
          </LinearGradient>
        ) : (
          <View style={[styles.check, { width: size, height: size, borderWidth: 2, borderColor: colors.lineHi, backgroundColor: "rgba(0,0,0,0.2)" }]} />
        )}
      </Animated.View>
    </View>
  );
  if (!onPress) return box;
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      {box}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardOuter: { marginBottom: space(3), borderRadius: radius.md },
  cardBorder: { borderRadius: radius.md, padding: 1 },
  cardFace: { borderRadius: radius.md - 1, padding: space(4), overflow: "hidden" },
  button: {
    borderRadius: radius.pill,
    paddingVertical: space(3.75),
    paddingHorizontal: space(5),
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  shine: { position: "absolute", left: 0, right: 0, top: 0, height: "55%" },
  buttonText: { fontSize: 16, fontFamily: fonts.bold, letterSpacing: 0.2 },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineHi,
    paddingVertical: space(2.25),
    paddingHorizontal: space(4),
  },
  badgeWrap: { position: "absolute", top: -7, right: -5 },
  badge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.violet, borderWidth: 2, borderColor: colors.bg,
  },
  badgeText: { color: "#FFFFFF", fontFamily: fonts.extrabold, fontSize: 11, lineHeight: 13 },
  disclosure: {
    flexDirection: "row", alignItems: "center", gap: space(3), padding: space(3.5),
    borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineHi, backgroundColor: "rgba(255,255,255,0.03)",
  },
  disclosureIcon: {
    width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,122,26,0.16)", borderWidth: 1, borderColor: "rgba(255,181,71,0.4)",
  },
  inputWrap: {
    backgroundColor: "rgba(4, 9, 20, 0.55)",
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  input: {
    color: colors.text,
    paddingHorizontal: space(4),
    paddingVertical: space(3.25),
    fontSize: 16,
  },
  error: {
    backgroundColor: "rgba(255,90,106,0.12)",
    borderColor: "rgba(255,90,106,0.4)",
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: space(3),
    marginVertical: space(2),
  },
  check: { borderRadius: 8, alignItems: "center", justifyContent: "center" },
});

/**
 * Açılır-kapanır bölüm: kenarlı, dokunulabilir olduğu belli bir satır (simge + başlık +
 * açıklama + dönen ok). Açılınca içerik aşağı kayarak gelir.
 */
export function Disclosure({
  title, subtitle, icon = "＋", open, onToggle, children,
}: {
  title: string; subtitle?: string; icon?: string; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  const { pressed, onPressIn, onPressOut } = usePress("select");
  const rot = useAnimatedValue(open ? 1 : 0, 220);
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] });
  return (
    <View style={{ marginVertical: space(2) }}>
      <Pressable
        onPress={onToggle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? "Kapatmak için dokun" : "Açmak için dokun"}
      >
        <Animated.View style={[styles.disclosure, open && { borderColor: colors.orange, borderStyle: "solid", backgroundColor: "rgba(255,122,26,0.08)" }, { transform: [{ scale }] }]}>
          <View style={styles.disclosureIcon}>
            <Text style={{ color: colors.orangeSoft, fontFamily: fonts.extrabold, fontSize: 15 }}>{icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 15 }}>{title}</Text>
            {subtitle ? <Text style={[type.small, { marginTop: 1 }]}>{subtitle}</Text> : null}
          </View>
          <Animated.Text
            style={{ color: colors.orangeSoft, fontSize: 18, fontFamily: fonts.bold, transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }) }] }}
          >
            ⌄
          </Animated.Text>
        </Animated.View>
      </Pressable>
      {open ? (
        <Appear from={-8} duration={260} style={{ marginTop: space(3) }}>
          {children}
        </Appear>
      ) : null}
    </View>
  );
}

/**
 * Uygulama içi onay penceresi. Web önizlemede tarayıcının confirm() penceresi
 * engellenebildiği için (ör. gömülü tarayıcı) onaylar bununla gösterilir.
 */
export type ConfirmRequest = { title: string; message: string; ok: string; onConfirm: () => void };
export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  return (
    <Modal visible={!!request} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(4,8,20,0.72)", justifyContent: "center", padding: space(5) }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: "#132042", borderRadius: radius.lg, padding: space(5), borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}>
          <Text style={type.h3}>{request?.title}</Text>
          <Text style={[type.body, { marginTop: space(2), color: colors.muted }]}>{request?.message}</Text>
          <View style={{ marginTop: space(4), gap: space(2) }}>
            <Button kind="danger" title={request?.ok ?? "Tamam"} onPress={() => { const fn = request?.onConfirm; onClose(); fn?.(); }} />
            <Button kind="ghost" title="Vazgeç" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
