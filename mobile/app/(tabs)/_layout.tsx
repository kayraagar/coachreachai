import { useEffect } from "react";
import { Redirect, Tabs } from "expo-router";
import { Alert } from "react-native";
import { TabBar } from "@/components/TabBar";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { importPendingDraft } from "@/lib/afterAuth";
import { colors, fonts } from "@/lib/theme";

export default function TabsLayout() {
  const { ready, session, profile } = useAuth();

  // Önceki aktarım ağ hatasıyla yarım kaldıysa: aynı requestId ile tekrar dene.
  useEffect(() => {
    if (profile?.role !== "student") return;
    importPendingDraft()
      .then(({ message }) => message && Alert.alert("Çita", message))
      .catch(() => undefined);
  }, [profile?.role]);

  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/hosgeldin" />;
  if (profile && profile.role !== "student") return <Redirect href="/" />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: "#0D1730" },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17 },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: "transparent" },
        animation: "shift",
      }}
    >
      <Tabs.Screen name="anasayfa" options={{ title: "Ana Sayfa", headerShown: false }} />
      <Tabs.Screen name="koc" options={{ title: "Koç" }} />
      <Tabs.Screen name="program" options={{ title: "Program" }} />
      <Tabs.Screen name="gelisim" options={{ title: "Gelişim" }} />
      <Tabs.Screen name="profil" options={{ title: "Profil" }} />
    </Tabs>
  );
}
