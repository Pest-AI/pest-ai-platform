import type { LucideIcon } from "lucide-react-native";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react-native";
import type * as React from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { T } from "@/components/ui";
import { formColumn } from "@/lib/layout";
import { colors, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

export const ENROLMENT_STEPS = ["Contour", "Foncier", "Sol et eau", "Cultures prévues", "Récapitulatif"] as const;

type Next = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  /** Pourquoi le bouton est grisé, affiché au-dessus. */
  reason?: string | null;
  /** Bouton à gauche du principal (« Passer », « Brouillon »…). */
  secondary?: { label: string; onPress: () => void } | null;
};

/**
 * Cadre d'une étape (lot 19F, maquettes « Nouveau producteur » et « Nouvelle parcelle ») :
 * bande verte avec retour, parcours, « 2/5 », barre segmentée or et titre à icône ; contenu
 * défilant ; en bas, toujours visibles sous le pouce, « Passer » et le bouton principal.
 *
 * `step` compte depuis 0 dans `steps`. `step < 0` : écran préalable (choix du producteur),
 * sans numéro ni barre.
 */
export function StepShell({
  step,
  title,
  hint,
  steps = ENROLMENT_STEPS,
  kicker = "Enrôlement",
  icon: Icon,
  saved,
  onBack,
  onClose,
  next,
  children,
}: {
  step: number;
  /** Étapes du parcours (enrôlement par défaut ; visite…). */
  steps?: readonly string[];
  /** Nom du parcours, en clair sur la bande (« Nouvelle parcelle · Awa Diop »). */
  kicker?: string;
  title: string;
  hint?: string;
  icon?: LucideIcon;
  /** Affiche « Brouillon enregistré » au-dessus des boutons. */
  saved?: boolean;
  onBack: () => void;
  onClose: () => void;
  next: Next;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const counted = step >= 0;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
        <StatusLight />
        <View style={[formColumn, { gap: 14 }]}>
          <View style={styles.bar}>
            <RoundButton Icon={ChevronLeft} label={step <= 0 ? "Quitter" : "Étape précédente"} onPress={onBack} />
            <T style={styles.kicker} numberOfLines={1}>
              {kicker}
            </T>
            {counted ? (
              <T style={styles.count}>
                {step + 1}/{steps.length}
              </T>
            ) : null}
            <RoundButton Icon={X} label="Fermer (le brouillon est gardé)" onPress={onClose} />
          </View>
          {counted ? (
            <View
              style={styles.progress}
              accessibilityRole="progressbar"
              accessibilityLabel={`Étape ${step + 1} sur ${steps.length}`}
              accessibilityValue={{ min: 1, max: steps.length, now: step + 1 }}
            >
              {steps.map((s, i) => (
                <View key={s} style={[styles.segment, i <= step && { backgroundColor: colors.lime }]} />
              ))}
            </View>
          ) : null}
          <View style={styles.titleRow}>
            {Icon ? <Icon size={26} color={colors.lime} strokeWidth={2} /> : null}
            <T style={styles.title} accessibilityRole="header" numberOfLines={2}>
              {title}
            </T>
          </View>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[formColumn, { padding: 18, gap: 12, paddingBottom: 28 }]}>
        {hint ? <T style={styles.hint}>{hint}</T> : null}
        {children}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={[formColumn, { gap: 8 }]}>
          {next.disabled && next.reason ? (
            <T style={styles.reason}>{next.reason}</T>
          ) : saved ? (
            <View style={styles.saved}>
              <Check size={15} color={colors.success} strokeWidth={2.6} />
              <T style={{ color: colors.success, fontSize: 13, fontWeight: "700" }}>Brouillon enregistré</T>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {next.secondary ? (
              <Pressable
                onPress={next.secondary.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.skip, pressed && { opacity: 0.8 }]}
              >
                <T style={{ color: colors.forest, fontSize: 16, fontWeight: "700" }}>{next.secondary.label}</T>
              </Pressable>
            ) : null}
            <Pressable
              onPress={next.onPress}
              disabled={next.disabled || next.loading}
              accessibilityRole="button"
              accessibilityState={{ disabled: next.disabled || next.loading, busy: next.loading }}
              style={({ pressed }) => [styles.next, (pressed || next.disabled) && { opacity: next.disabled ? 0.45 : 0.85 }]}
            >
              {next.loading ? <ActivityIndicator color="#fff" /> : null}
              <T style={styles.nextLabel} numberOfLines={1}>
                {next.label}
              </T>
              {next.loading ? null : (next.icon ?? <ChevronRight size={22} color="#fff" strokeWidth={2.4} />)}
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  band: {
    backgroundColor: colors.forest,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  bar: { flexDirection: "row", alignItems: "center", gap: 12 },
  kicker: { flex: 1, minWidth: 0, color: colors.onForestMuted, fontSize: 15, fontWeight: "400" },
  count: { color: "#fff", fontSize: 15, fontWeight: "600" },
  progress: { flexDirection: "row", gap: 6 },
  segment: { flex: 1, height: 6, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.25)" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, color: "#fff", fontSize: 26, fontWeight: "600", lineHeight: 32 },
  hint: { color: colors.muted, fontSize: 15, fontWeight: "400", lineHeight: 21 },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  reason: { color: colors.muted, fontSize: 13, fontWeight: "500", textAlign: "center" },
  saved: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  skip: {
    height: 60,
    paddingHorizontal: 20,
    borderRadius: 30,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  next: {
    flex: 1,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.forest,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  nextLabel: { color: "#fff", fontSize: 18, fontWeight: "600", flexShrink: 1 },
});
