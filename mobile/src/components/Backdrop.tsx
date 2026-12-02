/**
 * Ekran arka planı: koyu gradyan + yavaşça süzülen iki yumuşak ışık hüzmesi
 * (turuncu ve mor). Dikkat dağıtmayacak kadar soluk; içerik her zaman önde.
 */
import { Animated, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { useLoop } from "./motion";
import { gradients } from "@/lib/theme";

function Glow({ color, size, opacity }: { color: string; size: number; opacity: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={`g${color.slice(1)}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={size / 2} cy={size / 2} rx={size / 2} ry={size / 2} fill={`url(#g${color.slice(1)})`} />
    </Svg>
  );
}

export function Backdrop({ intensity = 1 }: { intensity?: number }) {
  const t = useLoop(14000);
  const a = t.interpolate({ inputRange: [0, 1], outputRange: [0, 40] });
  const b = t.interpolate({ inputRange: [0, 1], outputRange: [0, -30] });
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} pointerEvents="none">
      <LinearGradient colors={gradients.bg} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0.3, y: 1 }} />
      <Animated.View style={{ position: "absolute", top: -140, right: -120, transform: [{ translateX: b }, { translateY: a }] }}>
        <Glow color="#FF7A1A" size={420} opacity={0.22 * intensity} />
      </Animated.View>
      <Animated.View style={{ position: "absolute", bottom: -160, left: -160, transform: [{ translateX: a }, { translateY: b }] }}>
        <Glow color="#8B6CFF" size={480} opacity={0.2 * intensity} />
      </Animated.View>
    </View>
  );
}
