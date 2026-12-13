import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFonts, Sora_400Regular, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from "@expo-google-fonts/sora";
import { Backdrop } from "@/components/Backdrop";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { startStoreSync } from "@/lib/store";
import { colors, fonts } from "@/lib/theme";

const headerOptions = {
  headerStyle: { backgroundColor: "#0D1730" },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17 },
  headerShadowVisible: false,
} as const;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Sora_400Regular, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold });
  // Font yüklenemezse sistem fontuyla devam: uygulama asla boş ekranda kalmaz.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StoreSync />
        <StatusBar style="light" />
        <Stack
          screenLayout={({ children }) => (
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
              <Backdrop />
              {children}
            </View>
          )}
          screenOptions={{
            ...headerOptions,
            contentStyle: { backgroundColor: colors.bg },
            headerBackTitle: "Geri",
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="hosgeldin" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="tanisma" options={{ title: "Tanışalım" }} />
          <Stack.Screen name="konular" options={{ title: "Eksik konular" }} />
          <Stack.Screen name="hazir" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="onizleme" options={{ title: "Haftalık programın" }} />
          <Stack.Screen name="kayit" options={{ title: "Programı kaydet" }} />
          <Stack.Screen name="giris" options={{ title: "Giriş yap" }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="plus" options={{ title: "Çita+", animation: "slide_from_bottom" }} />
          <Stack.Screen name="uyelik" options={{ title: "Paketler", animation: "slide_from_bottom" }} />
          <Stack.Screen name="teklif" options={{ title: "Çita+", headerBackVisible: false, gestureEnabled: false }} />
          <Stack.Screen name="bire-bir-talep" options={{ title: "Çita Bire Bir" }} />
          <Stack.Screen name="birebir" options={{ title: "Bire Bir paketim" }} />
          <Stack.Screen name="donem" options={{ title: "Sınava kadar planın" }} />
          <Stack.Screen name="kaynaklar" options={{ title: "Kaynak önerileri" }} />
          <Stack.Screen name="soru" options={{ title: "Çita'ya sor", animation: "slide_from_bottom", gestureDirection: "vertical" }} />
          <Stack.Screen name="deneme" options={{ title: "Deneme", animation: "slide_from_bottom" }} />
          <Stack.Screen name="tekrar/[id]" options={{ title: "Tekrar" }} />
          <Stack.Screen name="veli" options={{ headerShown: false }} />
          <Stack.Screen name="veli-kayit" options={{ title: "Veli hesabı" }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/** Oturum açıkken StoreKit'i dinler: bitmemiş işlemler ve yenilemeler doğrulanınca paket yenilenir. */
function StoreSync() {
  const { session, refresh } = useAuth();
  const signedIn = Boolean(session);
  useEffect(() => (signedIn ? startStoreSync(() => void refresh()) : undefined), [signedIn, refresh]);
  return null;
}
