/**
 * Çita tasarım dili (v2): derin uzay laciverti zemin, sıcak turuncu ana vurgu,
 * yapay zekâyı hissettiren mor/camgöbeği ikincil ışıltılar. Yüzeyler cam gibi
 * (yarı saydam + ince parlak kenar), butonlar Duolingo tarzı "basılabilir"
 * (alt dudak + yaylı animasyon). Sadelik korunur: az renk, bol boşluk.
 */
import { Platform, type ViewStyle } from "react-native";

export const colors = {
  bg: "#0A1224",
  bgDeep: "#060C1A",
  card: "#121F3B",
  cardHi: "#1A2B50",
  glass: "rgba(26, 43, 80, 0.62)",
  glassHi: "rgba(40, 62, 110, 0.55)",
  line: "rgba(140, 170, 230, 0.16)",
  lineHi: "rgba(170, 200, 255, 0.32)",
  text: "#F6F1EA",
  muted: "#8C9AB4",
  orange: "#FF7A1A",
  orangeHi: "#FF9A3D",
  orangeLip: "#C24F00",
  orangeSoft: "#FFB547",
  orangeInk: "#2B1300",
  violet: "#8B6CFF",
  violetLip: "#5A3FD1",
  cyan: "#3FD8FF",
  success: "#3CD68F",
  successLip: "#1E9A60",
  danger: "#FF5A6A",
  dangerLip: "#C22D3D",
  warning: "#FFC145",
  test: "#B388FF",
};

export const gradients = {
  primary: ["#FFA14A", "#FF7A1A", "#FF5E1F"] as const,
  ai: ["#8B6CFF", "#5E8BFF", "#3FD8FF"] as const,
  success: ["#5BE6A6", "#3CD68F"] as const,
  card: ["rgba(36, 56, 100, 0.72)", "rgba(16, 28, 56, 0.72)"] as const,
  border: ["rgba(190, 210, 255, 0.38)", "rgba(190, 210, 255, 0.06)", "rgba(255, 140, 60, 0.22)"] as const,
  bg: ["#0D1730", "#0A1224", "#070D1C"] as const,
};

export const radius = { sm: 10, md: 18, lg: 24, xl: 30, pill: 999 };
export const space = (n: number) => n * 4;

export const fonts = {
  regular: "Sora_400Regular",
  semibold: "Sora_600SemiBold",
  bold: "Sora_700Bold",
  extrabold: "Sora_800ExtraBold",
};

export const type = {
  h1: { fontSize: 28, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.8 },
  h2: { fontSize: 20, fontFamily: fonts.bold, color: colors.text, letterSpacing: -0.4 },
  h3: { fontSize: 16, fontFamily: fonts.semibold, color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  label: { fontSize: 11, fontFamily: fonts.bold, color: colors.muted, letterSpacing: 1.2, textTransform: "uppercase" as const },
};

/** Platformlar arası gölge/parıltı. Web'de boxShadow, native'de shadow*. */
export function glow(color: string, size = 18, opacity = 0.45, y = 8): ViewStyle {
  if (Platform.OS === "web") {
    return { boxShadow: `0px ${y}px ${size * 1.6}px ${hexA(color, opacity)}` } as ViewStyle;
  }
  return { shadowColor: color, shadowOpacity: opacity, shadowRadius: size, shadowOffset: { width: 0, height: y }, elevation: Math.round(size / 2) };
}

export const shadow = {
  card: glow("#000000", 16, 0.35, 10),
  float: glow("#000000", 24, 0.5, 14),
};

/** "#RRGGBB" + opaklık → rgba(). */
export function hexA(hex: string, a: number) {
  if (!hex.startsWith("#") || hex.length !== 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
