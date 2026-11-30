import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
import {
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
  Urbanist_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/urbanist";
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

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({ Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold, Urbanist_800ExtraBold, JetBrainsMono_500Medium });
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
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#F3F6F4" }}>
          <NavRail />
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F3F6F4" } }} />
            <OfflineBanner />
            <BottomNav />
          </View>
        </View>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
