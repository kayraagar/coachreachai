/**
 * Ortak hareket parçaları (React Native Animated; Expo Go ve web'de çalışır).
 * - Appear: aşağıdan hafif kayarak + belirerek gelir (sıralı gecikme destekli)
 * - usePress: basınca yaylı küçülme + titreşim
 * - Pop: ilk görünüşte zıplayarak büyür
 * Sistem "hareketi azalt" ayarı açıksa animasyonlar kısalır/kapanır.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, type StyleProp, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";

export const ND = Platform.OS !== "web";

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => (reduceMotion = v))
  .catch(() => undefined);
export const motionReduced = () => reduceMotion;

export function haptic(kind: "tap" | "select" | "success" | "warn" = "tap") {
  if (Platform.OS === "web") return;
  try {
    if (kind === "success") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === "warn") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (kind === "select") void Haptics.selectionAsync();
    else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    /* titreşim yoksa sessiz geç */
  }
}

export function Appear({
  children, delay = 0, from = 14, style, axis = "y", duration = 420,
}: {
  children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle>; axis?: "x" | "y"; duration?: number;
}) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [v, delay, duration]);
  const shift = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return (
    <Animated.View style={[style, { opacity: v, transform: [axis === "y" ? { translateY: shift } : { translateX: shift }] }]}>
      {children}
    </Animated.View>
  );
}

export function Pop({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: ND })]).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Basınca 0..1 arası değer (0 = serbest, 1 = basılı) ve yaylı geri dönüş. */
export function usePress(hapticKind: Parameters<typeof haptic>[0] | null = "tap") {
  const pressed = useRef(new Animated.Value(0)).current;
  const onPressIn = () => {
    if (hapticKind) haptic(hapticKind);
    Animated.timing(pressed, { toValue: 1, duration: 70, useNativeDriver: ND }).start();
  };
  const onPressOut = () => {
    Animated.spring(pressed, { toValue: 0, friction: 4, tension: 220, useNativeDriver: ND }).start();
  };
  return { pressed, onPressIn, onPressOut };
}

/** Sürekli döngü (nefes alma, süzülme). */
export function useLoop(duration = 2400, enabled = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled || reduceMotion) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: duration / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(v, { toValue: 0, duration: duration / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [v, duration, enabled]);
  return v;
}

/** Değer değişince yumuşak geçiş yapan sayı (ilerleme çubukları için). */
export function useAnimatedValue(target: number, duration = 700) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: target, duration: reduceMotion ? 0 : duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, target, duration]);
  return v;
}
