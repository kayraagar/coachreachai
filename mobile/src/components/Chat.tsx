/**
 * Sohbet parçaları: yandan yaylanarak gelen balonlar, "Çita düşünüyor"
 * göstergesi ve cam görünümlü mesaj yazma çubuğu.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { MascotAvatar, type MascotPose } from "./Mascot";
import { ND, usePress } from "./motion";
import { TypingDots } from "./ui";
import { colors, fonts, glow, gradients, radius, space } from "@/lib/theme";

function useSlideIn(fromX: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: ND })]).start();
  }, [v, delay]);
  return {
    opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [fromX, 0] }) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
    ],
  };
}

export function CitaBubble({ children, mascotSize = 34, showMascot = true, delay = 0, pose = "hazir" }: { children: ReactNode; mascotSize?: number; showMascot?: boolean; delay?: number; pose?: MascotPose }) {
  const anim = useSlideIn(-18, delay);
  return (
    <Animated.View style={[{ flexDirection: "row", gap: space(2), alignItems: "flex-end", marginBottom: space(3) }, anim]}>
      <View style={{ width: mascotSize }}>{showMascot ? <MascotAvatar size={mascotSize} pose={pose} /> : null}</View>
      <View style={[styles.citaBorder, { maxWidth: "84%" }]}>
        <LinearGradient colors={["rgba(44,66,116,0.85)", "rgba(24,38,72,0.85)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.citaFace, Platform.OS === "web" && ({ backdropFilter: "blur(12px)" } as object)]}>
          {children}
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

export function UserBubble({ text, pending, failed, onPress }: { text: string; pending?: boolean; failed?: boolean; onPress?: () => void }) {
  const anim = useSlideIn(18);
  return (
    <Animated.View style={[{ alignSelf: "flex-end", maxWidth: "84%", marginBottom: space(3), borderRadius: radius.lg, borderBottomRightRadius: 6 }, anim, glow(colors.orange, 10, 0.3, 4)]}>
      <Pressable onPress={onPress} disabled={!onPress}>
        <LinearGradient colors={failed ? ["#7A3440", "#5A2430"] : gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.userFace, pending && { opacity: 0.65 }]}>
          <Text style={{ color: failed ? colors.text : colors.orangeInk, fontSize: 15, lineHeight: 21, fontWeight: "600" }}>{text}</Text>
          {failed ? <Text style={{ color: colors.text, fontSize: 12, fontFamily: fonts.bold, marginTop: 4 }}>Gönderilemedi · tekrar denemek için dokun ↻</Text> : null}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export function ThinkingBubble() {
  return (
    <CitaBubble pose="dusunuyor">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), paddingVertical: 2 }}>
        <TypingDots />
        <Text style={{ color: colors.muted, fontSize: 13 }}>Çita düşünüyor</Text>
      </View>
    </CitaBubble>
  );
}

function CameraIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Rect x="3" y="7" width="18" height="13" rx="3.5" stroke={color} strokeWidth={2} fill="none" />
      <Path d="M8.5 7l1.4-2.4h4.2L15.5 7" stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Circle cx="12" cy="13.5" r="3.4" stroke={color} strokeWidth={2} fill="none" />
    </Svg>
  );
}

function SendIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" stroke={color} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function RoundButton({ children, onPress, onLongPress, disabled, primary, label }: { children: ReactNode; onPress: () => void; onLongPress?: () => void; disabled?: boolean; primary?: boolean; label: string }) {
  const { pressed, onPressIn, onPressOut } = usePress(disabled ? null : "tap");
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLongPress={onLongPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled}>
      <Animated.View style={[{ transform: [{ scale }], opacity: disabled ? 0.45 : 1, borderRadius: 21 }, primary && !disabled && glow(colors.orange, 12, 0.55, 3)]}>
        <LinearGradient
          colors={primary ? gradients.primary : ["rgba(48,72,124,0.8)", "rgba(28,44,82,0.8)"]}
          style={[styles.round, !primary && { borderWidth: 1, borderColor: colors.lineHi }]}
        >
          {children}
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

export function Composer({
  value, onChangeText, onSend, onCamera, onCameraLong, busy, placeholder, inputProps,
}: {
  value: string; onChangeText: (t: string) => void; onSend: () => void; onCamera?: () => void; onCameraLong?: () => void; busy?: boolean; placeholder: string; inputProps?: TextInputProps;
}) {
  const canSend = !busy && !!value.trim();
  const ready = useRef(new Animated.Value(canSend ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(ready, { toValue: canSend ? 1 : 0, friction: 4, tension: 200, useNativeDriver: ND }).start();
  }, [canSend, ready]);
  return (
    <View style={styles.composerWrap}>
      <View style={[styles.composer, Platform.OS === "web" && ({ backdropFilter: "blur(18px)" } as object)]}>
        {onCamera ? (
          <RoundButton label="Soru fotoğrafı gönder" onPress={onCamera} onLongPress={onCameraLong} disabled={busy}>
            <CameraIcon color={colors.text} />
          </RoundButton>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[styles.input, Platform.OS === "web" && ({ outlineStyle: "none" } as object)]}
          onSubmitEditing={onSend}
          returnKeyType="send"
          maxLength={2000}
          {...inputProps}
        />
        <Animated.View style={{ transform: [{ scale: ready.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }}>
          <RoundButton label="Gönder" primary onPress={onSend} disabled={!canSend}>
            <SendIcon color={colors.orangeInk} />
          </RoundButton>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  citaBorder: { borderRadius: radius.lg, borderBottomLeftRadius: 6, padding: 1, backgroundColor: colors.lineHi },
  citaFace: { borderRadius: radius.lg - 1, borderBottomLeftRadius: 5, paddingVertical: space(3), paddingHorizontal: space(3.5) },
  userFace: { borderRadius: radius.lg, borderBottomRightRadius: 6, paddingVertical: space(3), paddingHorizontal: space(3.5) },
  composerWrap: { paddingHorizontal: space(3), paddingTop: space(2), paddingBottom: space(1) },
  composer: {
    flexDirection: "row", alignItems: "center", gap: space(2), padding: space(1.5),
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: "rgba(16, 28, 56, 0.82)",
  },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingHorizontal: space(2), paddingVertical: space(2) },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
});
