import { usePathname } from "expo-router";
import { RefreshCw, WifiOff } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TAB_ROUTES } from "@/components/bottom-nav";
import { useLayout } from "@/lib/layout";
import { T } from "@/components/ui";
import { useOnline } from "@/lib/network";
import { useSession } from "@/lib/session";
import { colors } from "@/theme";

/** Bandeau affiché en bas de l'écran (sans masquer les en-têtes) tant que le téléphone est hors ligne. */
export function OfflineBanner() {
  const online = useOnline();
  const { offline: serverPending, status } = useSession();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const layout = useLayout();
  // Réseau présent mais serveur pas encore joint (il démarre) : on le dit, sans alarmer.
  const waking = online && serverPending && status === "signedIn";
  if (online && !waking) return null;
  const aboveNav = TAB_ROUTES.includes(pathname) && !layout.rail; // la barre d'onglets porte déjà la marge du bas
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { paddingBottom: aboveNav ? 10 : insets.bottom + 10 }]}
      pointerEvents="none"
    >
      {waking ? <RefreshCw size={16} color={colors.night} /> : <WifiOff size={16} color={colors.night} />}
      <T style={styles.text}>
        {waking
          ? "Connexion au serveur… Vous pouvez travailler : vos données sont sur le téléphone."
          : "Hors ligne : vos saisies sont gardées et partiront au retour du réseau."}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.gold,
    paddingTop: 10,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  text: { color: colors.night, fontSize: 13, fontWeight: "600", flex: 1 },
});
