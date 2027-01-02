/**
 * Onglets en pastille blanche (02/01/2027) : deux écrans voisins présentés comme une seule page
 * (Campagne / Agenda, Code PIN / Mot de passe). Toucher un onglet remplace l'écran, sans empiler.
 */
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { colors, shadow } from "@/theme";

export type SegmentTab = { key: string; label: string; href: string };

/** Mon programme : la campagne et l'agenda personnel. */
export const PLANNING_TABS: SegmentTab[] = [
  { key: "campagne", label: "Campagne", href: "/programme" },
  { key: "agenda", label: "Agenda", href: "/agenda" },
];

/** Sécurité : code PIN et mot de passe. */
export const SECURITY_TABS: SegmentTab[] = [
  { key: "pin", label: "Code PIN", href: "/code-pin" },
  { key: "password", label: "Mot de passe", href: "/mot-de-passe" },
];

export function SegmentTabs({ tabs, active }: { tabs: SegmentTab[]; active: string }) {
  const router = useRouter();
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            onPress={() => (on ? undefined : router.replace(t.href as never))}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && { backgroundColor: colors.forest }]}
          >
            <T style={{ fontSize: 15, fontWeight: "500", color: on ? "#fff" : colors.muted }} numberOfLines={1}>
              {t.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: 999, padding: 4, ...shadow.card },
  tab: { flex: 1, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
});
