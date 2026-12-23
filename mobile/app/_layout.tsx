import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AutoSync } from "@/components/auto-sync";
import { BottomNav, NavRail } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { startMonitoring } from "@/lib/monitoring";
import { registerServiceWorker } from "@/lib/pwa";
import { SessionProvider } from "@/lib/session";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    // Lot 19 : TeX Gyre Adventor (famille de Century Gothic, licence GUST) en deux graisses.
    PestGothic: require("../assets/fonts/texgyreadventor-regular.otf"),
    PestGothicBold: require("../assets/fonts/texgyreadventor-bold.otf"),
    JetBrainsMono_500Medium,
  });
  useEffect(() => {
    registerServiceWorker();
    void startMonitoring();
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
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#F4F8F5" }}>
          <NavRail />
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F4F8F5" } }} />
            <OfflineBanner />
            <BottomNav />
          </View>
        </View>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
