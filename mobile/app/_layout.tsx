import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AutoSync } from "@/components/auto-sync";
import { AppFrame } from "@/components/app-frame";
import { BottomNav } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { startMonitoring } from "@/lib/monitoring";
import { registerServiceWorker } from "@/lib/pwa";
import { SessionProvider } from "@/lib/session";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    // 2027 : Poppins (licence OFL) en trois graisses ; seules celles-ci entrent dans l'app.
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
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
        {/* Forme d'app mobile partout : cadre centré selon l'appareil, barre d'onglets en bas. */}
        <AppFrame>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
          <OfflineBanner />
          <BottomNav />
        </AppFrame>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
