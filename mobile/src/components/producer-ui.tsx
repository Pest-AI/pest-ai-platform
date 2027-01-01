/**
 * App producteur, direction artistique 2027 : l'accueil garde la bande verte ; les autres
 * écrans ont un en-tête clair (bouton rond blanc, titre centré) et leur information
 * principale dans une carte verte, comme la carte météo de la maquette de référence.
 */
import { useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Bell, ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/ui";
import { formColumn } from "@/lib/layout";
import { colors, radius, shadow } from "@/theme";

/** Bouton rond blanc de l'en-tête clair. */
export function HeaderButton({ Icon, label, onPress, dot }: { Icon: LucideIcon; label: string; onPress: () => void; dot?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}
    >
      <Icon size={22} color={colors.ink} strokeWidth={2} />
      {dot ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

/**
 * En-tête clair : retour à gauche, titre centré, et à droite un bouton au choix
 * (par défaut la cloche des alertes).
 */
export function PageHeader({ title, right, back }: { title: string; right?: ReactNode | null; back?: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const goBack = back ?? (() => (router.canGoBack() ? router.back() : router.replace("/accueil")));
  return (
    <View style={[formColumn, styles.header, { paddingTop: insets.top + 14 }]}>
      <HeaderButton Icon={ChevronLeft} label="Retour" onPress={goBack} />
      <T style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </T>
      {right === undefined ? <HeaderButton Icon={Bell} label="Alertes" onPress={() => router.push("/alertes")} /> : right ?? <View style={{ width: 48 }} />}
    </View>
  );
}

/** Carte verte qui porte l'information principale d'un écran (texte blanc dedans). */
export function HeroCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.hero, style]}>{children}</View>;
}

/** Titre de section sur le fond clair (« Mes services », « Plus tard »…). */
export function Section({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
      <T style={{ flex: 1, fontSize: 19, fontWeight: "500", color: colors.ink }} accessibilityRole="header">
        {children}
      </T>
      {right}
    </View>
  );
}

export const pageStyles = StyleSheet.create({
  /** Colonne du contenu sous l'en-tête clair. */
  body: { ...formColumn, paddingHorizontal: 18, gap: 12 },
});

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingBottom: 14 },
  title: { flex: 1, textAlign: "center", fontSize: 20, fontWeight: "500", color: colors.ink },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  dot: { position: "absolute", top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.canvas },
  hero: { backgroundColor: colors.forest, borderRadius: radius.xl, padding: 20, gap: 16 },
});
