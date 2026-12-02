import { router } from "expo-router";
import { Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { LiveMascot } from "@/components/LiveMascot";
import { Appear, Pop } from "@/components/motion";
import { Button } from "@/components/ui";
import { colors, fonts, radius, space, type } from "@/lib/theme";

function AiBadge() {
  return (
    <LinearGradient colors={["rgba(139,108,255,0.28)", "rgba(63,216,255,0.18)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.25), borderWidth: 1, borderColor: "rgba(160,140,255,0.45)" }}>
      <Text style={{ color: colors.cyan, fontSize: 12 }}>✦</Text>
      <Text style={{ color: colors.text, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.4 }}>Yapay zekâ destekli çalışma koçu</Text>
    </LinearGradient>
  );
}

export default function Welcome() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "transparent", paddingHorizontal: space(6), paddingBottom: space(4), justifyContent: "space-between" }}>
      <View style={{ alignItems: "center", marginTop: space(8) }}>
        <Pop>
          <LiveMascot size={220} pose="selam" halo />
        </Pop>
        <Appear delay={250}>
          <Text style={[type.h1, { fontSize: 46, marginTop: space(4), textAlign: "center", letterSpacing: -1.5 }]}>Çita</Text>
        </Appear>
        <Appear delay={350} style={{ marginTop: space(3) }}>
          <AiBadge />
        </Appear>
        <Appear delay={450}>
          <Text style={[type.body, { textAlign: "center", color: colors.muted, marginTop: space(4) }]}>YKS ve LGS için kısa, net, hedef odaklı çalışma koçun.</Text>
        </Appear>
        <Appear delay={600}>
          <Text style={[type.body, { textAlign: "center", marginTop: space(5), fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 }]}>
            Hesap açmadan <Text style={{ color: colors.orangeSoft }}>2 dakikada</Text> haftalık programını çıkaralım. Hazır mısın?
          </Text>
        </Appear>
      </View>
      <View>
        <Appear delay={750}>
          <Button title="Tanışalım  →" onPress={() => router.push("/tanisma")} />
        </Appear>
        <Appear delay={830}>
          <Button title="Giriş Yap" kind="secondary" onPress={() => router.push("/giris")} />
        </Appear>
        <Appear delay={910}>
          <Button title="Veliyim" kind="ghost" small onPress={() => router.push("/veli-kayit")} />
        </Appear>
      </View>
    </SafeAreaView>
  );
}
