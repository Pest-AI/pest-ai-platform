import { ArrowLeft, ArrowRight, X } from "lucide-react-native";
import type * as React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, T } from "@/components/ui";
import { formColumn } from "@/lib/layout";
import { colors, shadow } from "@/theme";

export const ENROLMENT_STEPS = [
  "Producteur",
  "Contour",
  "Foncier",
  "Sol et eau",
  "Mesures du sol",
  "Récapitulatif",
] as const;

/**
 * Cadre d'une étape de l'enrôlement : en-tête (retour, étape, barre de progression), contenu
 * défilant, boutons en bas d'écran toujours visibles (pouce).
 */
export function StepShell({
  step,
  title,
  hint,
  steps = ENROLMENT_STEPS,
  kicker = "Enrôlement",
  onBack,
  onClose,
  next,
  children,
}: {
  step: number;
  /** Étapes du parcours (enrôlement par défaut ; visite…). */
  steps?: readonly string[];
  kicker?: string;
  title: string;
  hint?: string;
  onBack: () => void;
  onClose: () => void;
  next: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    loading?: boolean;
    icon?: React.ReactNode;
    /** Pourquoi le bouton est grisé, affiché au-dessus. */
    reason?: string | null;
    secondary?: { label: string; onPress: () => void } | null;
  };
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // Dernière étape : l'action qui conclut (AgroID, visite) passe en or.
  const last = step === steps.length - 1;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={[formColumn, { gap: 10 }]}>
          <View style={styles.bar}>
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel={step === 0 ? "Quitter" : "Étape précédente"}
              hitSlop={10}
              style={styles.icon}
            >
              <ArrowLeft size={22} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 13, fontWeight: "700", color: colors.goldDeep }}>
                {kicker} · étape {step + 1} sur {steps.length}
              </T>
              <T
                style={{ fontSize: 23, fontWeight: "800", letterSpacing: -0.3 }}
                accessibilityRole="header"
                numberOfLines={1}
              >
                {title}
              </T>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={`Fermer : ${kicker.toLowerCase()}`}
              hitSlop={10}
              style={styles.icon}
            >
              <X size={20} color={colors.ink} />
            </Pressable>
          </View>
          <View
            style={styles.progress}
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 1,
              max: steps.length,
              now: step + 1,
            }}
          >
            {steps.map((s, i) => (
              <View
                key={s}
                style={[
                  styles.segment,
                  i < step && { backgroundColor: colors.forest },
                  i === step && { backgroundColor: colors.gold },
                ]}
              />
            ))}
          </View>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          formColumn,
          { padding: 18, gap: 16, paddingBottom: 32 },
        ]}
      >
        {hint ? (
          <T style={{ color: colors.muted, fontSize: 15, fontWeight: "600", lineHeight: 21 }}>{hint}</T>
        ) : null}
        {children}
      </ScrollView>

      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        <View style={[formColumn, { gap: 8 }]}>
          {next.disabled && next.reason ? (
            <T
              style={{ color: colors.muted, fontSize: 13, textAlign: "center" }}
            >
              {next.reason}
            </T>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {next.secondary ? (
              <Button
                style={{ flex: 1 }}
                variant="secondary"
                label={next.secondary.label}
                onPress={next.secondary.onPress}
              />
            ) : null}
            <Button
              style={{ flex: next.secondary ? 1.4 : 1 }}
              variant={last ? "gold" : "primary"}
              label={next.label}
              icon={next.icon}
              trailing={next.icon ? undefined : <ArrowRight size={19} color={last ? colors.deep : colors.gold} strokeWidth={2.4} />}
              disabled={next.disabled}
              loading={next.loading}
              onPress={next.onPress}
            />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
  },
  bar: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  progress: { flexDirection: "row", gap: 6, paddingHorizontal: 4, marginTop: 4 },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D5DFD6",
  },
  footer: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 8,
    ...shadow.float,
  },
});
