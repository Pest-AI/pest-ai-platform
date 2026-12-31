/**
 * Briques de la fiche parcelle (charte 2027 : cartes blanches sans bordure, ombre douce,
 * illustrations de l'accueil, Outfit). Partagées par la fiche et ses blocs (visites, photos,
 * commune, météo, bilan de sol) pour que tout se lise d'un seul tenant.
 */
import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { T } from "@/components/ui";
import { colors } from "@/theme";

export function SheetCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[sheet.card, style]}>{children}</View>;
}

/** En-tête d'un bloc : illustration, titre, sous-titre, et à droite un lien ou un compteur. */
export function CardHead({ art, title, hint, right }: { art: FieldArtKind; title: string; hint?: string | null; right?: ReactNode }) {
  return (
    <View style={sheet.head}>
      <View style={sheet.art}>
        <FieldArt kind={art} size={30} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={sheet.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </T>
        {hint ? (
          <T style={sheet.hint} numberOfLines={2}>
            {hint}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Lien d'en-tête (« Modifier », « Tout voir »). */
export function HeadLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={sheet.headLink}>
      <T style={sheet.headLinkText}>{label}</T>
    </Pressable>
  );
}

/** Bouton du bas d'un bloc : plein (action principale) ou tonal (vert clair). */
export function SheetButton({
  label,
  onPress,
  tone = "tonal",
  busy,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "tonal";
  busy?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const primary = tone === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || busy), busy: Boolean(busy) }}
      style={({ pressed }) => [sheet.button, primary ? sheet.buttonPrimary : sheet.buttonTonal, (pressed || disabled) && { opacity: 0.8 }]}
    >
      {busy ? <ActivityIndicator color={primary ? "#fff" : colors.forest} /> : icon}
      <T style={[sheet.buttonText, { color: primary ? "#fff" : colors.forest }]} numberOfLines={1}>
        {label}
      </T>
      {!busy && !icon ? <ChevronRight size={18} color={primary ? "#fff" : colors.forest} /> : null}
    </Pressable>
  );
}

/** Ligne « libellé ……… valeur ». */
export function KeyValue({ label, value, last }: { label: string; value: ReactNode; last?: boolean }) {
  return (
    <View style={[sheet.kv, !last && sheet.kvLine]}>
      <T style={sheet.kvLabel}>{label}</T>
      {typeof value === "string" ? <T style={sheet.kvValue}>{value}</T> : value}
    </View>
  );
}

/** Texte d'état vide d'un bloc. */
export function EmptyLine({ children }: { children: ReactNode }) {
  return <T style={{ color: colors.muted, fontSize: 15 }}>{children}</T>;
}

export const sheet = StyleSheet.create({
  card: {
    backgroundColor: colors.canvas,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    shadowColor: "#1B1D1C",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  art: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "600" },
  hint: { fontSize: 13, color: colors.muted, marginTop: 1 },
  headLink: { paddingVertical: 4 },
  headLinkText: { fontSize: 15, color: colors.forest, fontWeight: "500" },
  button: { height: 50, borderRadius: 25, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16 },
  buttonPrimary: { backgroundColor: colors.forest },
  buttonTonal: { backgroundColor: colors.brand50 },
  buttonText: { fontSize: 16, fontWeight: "600", flexShrink: 1 },
  kv: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingVertical: 10 },
  kvLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  kvLabel: { color: colors.muted, fontSize: 15, flexShrink: 0 },
  kvValue: { fontWeight: "600", fontSize: 15, flexShrink: 1, textAlign: "right" },
});
