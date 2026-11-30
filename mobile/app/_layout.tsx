import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from "@expo-google-fonts/geist";
import { GeistMono_500Medium } from "@expo-google-fonts/geist-mono";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AutoSync } from "@/components/auto-sync";
import { BottomNav, NavRail } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { registerServiceWorker } from "@/lib/pwa";
import { SessionProvider } from "@/lib/session";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, GeistMono_500Medium });
  useEffect(() => {
    registerServiceWorker();
  }, []);
  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync();
  }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <AutoSync />
        {/* Téléphone : barre d'onglets en bas ; tablette et ordinateur : rail à gauche. */}
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.surface }}>
          <NavRail />
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
            <OfflineBanner />
            <BottomNav />
          </View>
        </View>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
