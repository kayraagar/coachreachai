/**
 * Canlı maskot: hafifçe süzülür ve nefes alır, dokununca sevinip zıplar
 * (ifade kısa süre `kutluyor`a geçer). `halo` arkasına turuncu-mor ışık halkası ekler.
 */
import { useRef, useState } from "react";
import { Animated, Pressable } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Mascot, resolvePose, type MascotMood, type MascotPose } from "./Mascot";
import { haptic, ND, useLoop } from "./motion";

const FULL_BODY: MascotPose[] = ["selam", "gosteriyor", "dusunuyorTam", "kutluyorTam", "planliyor", "kosuyor"];

export function LiveMascot({
  size = 64, mood, pose, halo = false, bounce = false, float = true, onPress,
}: {
  size?: number; mood?: MascotMood; pose?: MascotPose; halo?: boolean; bounce?: boolean; float?: boolean; onPress?: () => void;
}) {
  const t = useLoop(bounce ? 900 : 3200, float || bounce);
  const jump = useRef(new Animated.Value(0)).current;
  const [cheer, setCheer] = useState(false);
  const base = resolvePose(pose, mood, size);
  const shown: MascotPose = cheer ? (FULL_BODY.includes(base) ? "kutluyorTam" : "kutluyor") : base;

  const tap = () => {
    haptic("tap");
    setCheer(true);
    jump.setValue(0);
    Animated.sequence([
      Animated.timing(jump, { toValue: 1, duration: 160, useNativeDriver: ND }),
      Animated.spring(jump, { toValue: 0, friction: 3.2, tension: 160, useNativeDriver: ND }),
    ]).start(() => setTimeout(() => setCheer(false), 500));
    onPress?.();
  };

  const amp = bounce ? size * 0.1 : size * 0.04;
  const translateY = Animated.add(
    t.interpolate({ inputRange: [0, 1], outputRange: [0, -amp] }),
    jump.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.18] })
  );
  const scaleY = t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] });
  const rotate = jump.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-6deg"] });
  const haloScale = t.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] });

  return (
    <Pressable onPress={tap} accessibilityRole="image" accessibilityLabel="Çita" style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {halo ? (
        <Animated.View pointerEvents="none" style={{ position: "absolute", width: size * 1.6, height: size * 1.6, transform: [{ scale: haloScale }] }}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                <Stop offset="0.3" stopColor="#FF8A2A" stopOpacity={0.4} />
                <Stop offset="0.7" stopColor="#8B6CFF" stopOpacity={0.16} />
                <Stop offset="1" stopColor="#8B6CFF" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx="50" cy="50" r="50" fill="url(#halo)" />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={{ transform: [{ translateY }, { rotate }, { scaleY }] }}>
        <Mascot size={size} pose={shown} />
      </Animated.View>
    </Pressable>
  );
}
