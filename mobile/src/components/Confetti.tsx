/**
 * Konfeti patlaması: parçalar merkezden yukarı fırlar, dönerek düşer ve söner.
 * `fire` değeri her değiştiğinde yeniden patlar (0 = sessiz).
 */
import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import { motionReduced, ND } from "./motion";
import { colors } from "@/lib/theme";

const COLORS = [colors.orange, colors.orangeSoft, colors.violet, colors.cyan, colors.success, "#FFFFFF"];

type Piece = { dx: number; up: number; fall: number; rot: number; color: string; w: number; h: number; delay: number; round: boolean };

function makePieces(n: number, spread: number): Piece[] {
  // Deterministik değil ama her patlamada yeni dağılım istiyoruz.
  return Array.from({ length: n }, (_, i) => ({
    dx: (Math.random() - 0.5) * spread,
    up: 140 + Math.random() * 220,
    fall: 260 + Math.random() * 320,
    rot: (Math.random() - 0.5) * 900,
    color: COLORS[i % COLORS.length],
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 10,
    delay: Math.random() * 120,
    round: i % 4 === 0,
  }));
}

export function Confetti({ fire, count = 46, originY = 0.45 }: { fire: number; count?: number; originY?: number }) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(() => (fire ? makePieces(count, width * 1.1) : []), [fire, count, width]);

  useEffect(() => {
    if (!fire || motionReduced()) return;
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 1700, easing: Easing.linear, useNativeDriver: ND }).start();
  }, [fire, t]);

  if (!fire || motionReduced()) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => {
        const start = p.delay / 1700;
        const x = t.interpolate({ inputRange: [0, start, 1], outputRange: [0, 0, p.dx], extrapolate: "clamp" });
        // Yukarı fırla (ilk %30), sonra yerçekimiyle düş.
        const y = t.interpolate({ inputRange: [0, start, start + 0.3, 1], outputRange: [0, 0, -p.up, p.fall - p.up], extrapolate: "clamp" });
        const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.rot}deg`] });
        const opacity = t.interpolate({ inputRange: [0, start, start + 0.05, 0.75, 1], outputRange: [0, 0, 1, 1, 0], extrapolate: "clamp" });
        return (
          <Animated.View
            key={`${fire}-${i}`}
            style={{
              position: "absolute", left: width / 2, top: height * originY,
              width: p.w, height: p.round ? p.w : p.h, borderRadius: p.round ? p.w / 2 : 2, backgroundColor: p.color,
              opacity, transform: [{ translateX: x }, { translateY: y }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}
