/**
 * Yüzen cam alt menü: aktif sekmenin arkasında kayan turuncu parıltı,
 * seçilen simge zıplar, etiket belirginleşir. Native'de buzlu cam (BlurView).
 */
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tabs } from "expo-router";
import { TabIcon, type TabIconName } from "./TabIcon";
import { haptic, ND } from "./motion";
import { colors, fonts, glow, gradients, radius, shadow, space } from "@/lib/theme";

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICONS: Record<string, TabIconName> = { anasayfa: "anasayfa", koc: "koc", program: "program", gelisim: "gelisim", birebir: "birebir", profil: "profil" };

function Tab({ label, icon, focused, onPress, onLongPress }: { label: string; icon: TabIconName; focused: boolean; onPress: () => void; onLongPress: () => void }) {
  const s = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(s, { toValue: focused ? 1 : 0, friction: 6, tension: 140, useNativeDriver: ND }).start();
    if (focused) {
      pop.setValue(0.7);
      Animated.spring(pop, { toValue: 1, friction: 3, tension: 220, useNativeDriver: ND }).start();
    }
  }, [focused, s, pop]);
  const translateY = s.interpolate({ inputRange: [0, 1], outputRange: [3, -1] });
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={styles.tab}>
      <Animated.View style={{ alignItems: "center", transform: [{ translateY }, { scale: pop }] }}>
        <TabIcon name={icon} color={focused ? colors.orangeInk : colors.muted} size={22} />
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        style={[styles.label, { color: focused ? colors.text : colors.muted, opacity: s.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(state.index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: state.index, friction: 7, tension: 90, useNativeDriver: ND }).start();
  }, [state.index, x]);
  const n = state.routes.length;
  const slot = w / Math.max(1, n);
  const pillW = 50;

  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  const inner = (
    <View style={styles.row} onLayout={onLayout}>
      {w > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            { width: pillW, left: slot / 2 - pillW / 2, transform: [{ translateX: x.interpolate({ inputRange: [0, Math.max(1, n - 1)], outputRange: [0, slot * Math.max(1, n - 1)] }) }] },
            glow(colors.orange, 14, 0.6, 2),
          ]}
        >
          <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: radius.md }} />
        </Animated.View>
      ) : null}
      {state.routes.map((route, i) => {
        const { options } = descriptors[route.key];
        const label = typeof options.title === "string" ? options.title : route.name;
        const focused = state.index === i;
        return (
          <Tab
            key={route.key}
            label={label}
            icon={ICONS[route.name] ?? "koc"}
            focused={focused}
            onPress={() => {
              const ev = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !ev.defaultPrevented) {
                haptic("select");
                navigateToTab(route.key);
              }
            }}
            onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
          />
        );
      })}
    </View>
  );

  return (
    <View style={{ paddingHorizontal: space(4), paddingBottom: Math.max(insets.bottom, space(3)), paddingTop: space(2), backgroundColor: "transparent" }}>
      <View style={[styles.bar, shadow.float]}>
        {Platform.OS === "web" ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(14, 24, 48, 0.78)", backdropFilter: "blur(18px)" } as object]} />
        ) : (
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        )}
        <LinearGradient colors={["rgba(255,255,255,0.08)", "rgba(255,255,255,0)"]} style={[StyleSheet.absoluteFill, { height: 30 }]} pointerEvents="none" />
        {inner}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.lineHi,
    backgroundColor: "rgba(14, 24, 48, 0.6)",
  },
  row: { flexDirection: "row", paddingVertical: space(2) },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: space(1), gap: 4 },
  pill: { position: "absolute", top: space(2) + 2, height: 28, borderRadius: radius.sm + 2 },
  label: { fontSize: 11, fontFamily: fonts.semibold, letterSpacing: 0.2 },
});
