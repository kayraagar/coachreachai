/**
 * Görev tamamlama ödülleri:
 * - AnimatedCount: sayı artınca büyüyüp yeşil parlar, yanından '+1' yukarı süzülür.
 * - Celebration: konfeti + kutlayan Çita + görev kartı; ~2.4 sn sonra ya da dokununca kapanır.
 */
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Confetti } from "./Confetti";
import { Mascot } from "./Mascot";
import { haptic, ND } from "./motion";
import { colors, fonts, glow, gradients, radius, space, type } from "@/lib/theme";

export function AnimatedCount({ value, style, suffix }: { value: number; style?: StyleProp<TextStyle>; suffix?: string }) {
  const prev = useRef(value);
  const pop = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const [diff, setDiff] = useState(0);

  useEffect(() => {
    const d = value - prev.current;
    prev.current = value;
    if (d <= 0) return;
    setDiff(d);
    pop.setValue(0);
    float.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(pop, { toValue: 1, duration: 140, useNativeDriver: false }),
        Animated.spring(pop, { toValue: 0, friction: 4, tension: 120, useNativeDriver: false }),
      ]),
      Animated.timing(float, { toValue: 1, duration: 900, useNativeDriver: ND }),
    ]).start();
  }, [value, pop, float]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  const color = pop.interpolate({ inputRange: [0, 1], outputRange: [colors.text, colors.success] });
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
      <Animated.Text style={[style, { color, transform: [{ scale }] }]}>{value}</Animated.Text>
      {suffix ? <Text style={[style, { fontSize: 15, color: colors.muted, fontFamily: fonts.semibold, marginBottom: 4 }]}>{suffix}</Text> : null}
      {diff > 0 ? (
        <Animated.Text
          pointerEvents="none"
          style={{
            position: "absolute", left: "100%", top: 0, marginLeft: 4,
            color: colors.success, fontFamily: fonts.extrabold, fontSize: 15,
            opacity: float.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [6, -22] }) }],
          }}
        >
          +{diff}
        </Animated.Text>
      ) : null}
    </View>
  );
}

export type CelebrationInfo = { id: number; title: string; minutes?: number | null; dayDone?: boolean; done: number; total: number };

export function Celebration({ info, onClose }: { info: CelebrationInfo | null; onClose: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!info) return;
    haptic("success");
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: ND }).start();
    const t = setTimeout(() => {
      Animated.timing(v, { toValue: 0, duration: 220, useNativeDriver: ND }).start(onClose);
    }, info.dayDone ? 3200 : 2400);
    return () => clearTimeout(t);
  }, [info, v, onClose]);

  if (!info) return null;
  const headline = info.dayDone ? "Bugünü bitirdin! 🔥" : ["Harika iş!", "Süpersin!", "Bir tane daha bitti!", "Böyle devam!"][info.id % 4];
  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="alert" accessibilityLabel={`${headline} ${info.title} tamamlandı`}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(4,8,18,0.55)", opacity: v }]} />
      <Confetti fire={info.id} count={info.dayDone ? 70 : 44} originY={0.38} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space(6) }} pointerEvents="none">
        <Animated.View
          style={{
            alignSelf: "stretch", alignItems: "center",
            opacity: v,
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
          }}
        >
          <View style={{ marginBottom: -24, zIndex: 2 }}>
            <Mascot size={150} pose={info.dayDone ? "kutluyorTam" : "kutluyor"} />
          </View>
          <View style={[{ alignSelf: "stretch", borderRadius: radius.lg, padding: 1.5 }, glow(colors.success, 22, 0.45, 6)]}>
            <LinearGradient colors={[colors.success, colors.orangeSoft, colors.violet]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 1.5 }}>
              <LinearGradient colors={["#1C2E56", "#101C38"]} style={{ borderRadius: radius.lg - 1.5, paddingTop: space(8), paddingBottom: space(5), paddingHorizontal: space(5), alignItems: "center" }}>
                <Text style={[type.h1, { fontSize: 26, textAlign: "center" }]}>{headline}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), marginTop: space(2) }}>
                  <LinearGradient colors={gradients.success} style={{ width: 22, height: 22, borderRadius: 7, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: "#06351F", fontFamily: fonts.extrabold, fontSize: 13 }}>✓</Text>
                  </LinearGradient>
                  <Text style={[type.body, { fontFamily: fonts.semibold, flexShrink: 1 }]} numberOfLines={2}>{info.title}</Text>
                </View>
                <View style={{ flexDirection: "row", gap: space(2), marginTop: space(4) }}>
                  {info.minutes ? <Badge text={`+${info.minutes} dk`} color={colors.orangeSoft} /> : null}
                  <Badge text={`${info.done}/${info.total} görev`} color={colors.success} />
                </View>
              </LinearGradient>
            </LinearGradient>
          </View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.25), borderWidth: 1, borderColor: color, backgroundColor: "rgba(255,255,255,0.05)" }}>
      <Text style={{ color, fontFamily: fonts.bold, fontSize: 13 }}>{text}</Text>
    </View>
  );
}
