import type { ColorValue } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type TabIconName = "anasayfa" | "koc" | "program" | "gelisim" | "birebir" | "profil";

export function TabIcon({ name, color, size = 24 }: { name: TabIconName; color: ColorValue; size?: number }) {
  const s = { stroke: color, strokeWidth: 2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "anasayfa" && (
        <>
          <Path d="M4 11.5 12 5l8 6.5" {...s} />
          <Path d="M6 10v9h4.5v-5h3v5H18v-9" {...s} />
        </>
      )}
      {name === "profil" && (
        <>
          <Circle cx="12" cy="8.5" r="3.5" {...s} />
          <Path d="M5 19.5c1-3.4 3.8-5 7-5s6 1.6 7 5" {...s} />
        </>
      )}
      {name === "koc" && <Path d="M4 5h16v10H9l-5 4z" {...s} />}
      {name === "program" && (
        <>
          <Rect x="3.5" y="5" width="17" height="15" rx="2" {...s} />
          <Path d="M3.5 10h17M8 3v4M16 3v4" {...s} />
        </>
      )}
      {name === "gelisim" && <Path d="M4 19V5M4 19h16M7 15l4-4 3 3 5-6" {...s} />}
      {name === "birebir" && (
        <>
          <Circle cx="8.5" cy="9" r="3" {...s} />
          <Circle cx="16" cy="9" r="3" {...s} />
          <Path d="M3 19c.8-3 3-4.5 5.5-4.5S13.2 16 14 19M13 15.2c.9-.5 1.9-.7 3-.7 2.5 0 4.7 1.5 5.5 4.5" {...s} />
        </>
      )}
    </Svg>
  );
}
