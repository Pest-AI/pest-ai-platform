/** Composants de base de l'app mobile, aux couleurs et polices du Web OS. */
import type * as React from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  View,
  type ViewProps,
} from "react-native";

import { colors, fonts, radius, shadow } from "@/theme";
import { useLayout } from "@/lib/layout";

/** Pile de polices sur le web : la police livrée, puis celles du système si elle manque. */
const WEB_STACK = (family: string) => `${family}, system-ui, sans-serif`;

/** Famille à utiliser pour un texte : 500 en moyenne, 600 et plus en demi-gras. */
export function fontFor(weight?: TextStyle["fontWeight"], mono?: boolean): TextStyle {
  if (mono) return { fontFamily: fonts.mono };
  const n = weight === "bold" ? 700 : weight === undefined || weight === "normal" ? 400 : Number(weight) || 400;
  const family = n >= 700 ? fonts.heavy : n >= 600 ? fonts.bold : n >= 500 ? fonts.medium : fonts.sans;
  // Chaque graisse a sa propre famille : jamais de faux gras par-dessus (web comme mobile).
  return { fontFamily: Platform.OS === "web" ? WEB_STACK(family) : family, fontWeight: "normal" };
}

export function T({ style, mono, ...props }: TextProps & { mono?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {};
  // Tablette : textes un peu plus grands (lus à bout de bras), sans changer la mise en page.
  const { textScale } = useLayout();
  const scaled =
    textScale !== 1 && typeof flat.fontSize === "number"
      ? {
          fontSize: Math.round(flat.fontSize * textScale),
          ...(typeof flat.lineHeight === "number" ? { lineHeight: Math.round(flat.lineHeight * textScale) } : null),
        }
      : null;
  return <Text {...props} style={[{ color: colors.ink }, flat, scaled, fontFor(flat.fontWeight, mono)]} />;
}

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  label,
  variant = "primary",
  loading,
  icon,
  disabled,
  style,
  ...props
}: PressableProps & { label: string; variant?: Variant; loading?: boolean; icon?: React.ReactNode }) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      style={(state) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border },
        (state.pressed || disabled || loading) && { opacity: 0.75 },
        typeof style === "function" ? style(state) : style,
      ]}
      {...props}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon}
      <T style={[styles.buttonLabel, { color: v.fg }]}>{label}</T>
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.forest, fg: "#fff", border: colors.forest },
  secondary: { bg: colors.canvas, fg: colors.forest, border: colors.brand100 },
  ghost: { bg: "transparent", fg: colors.forest, border: "transparent" },
  danger: { bg: colors.danger, fg: "#fff", border: colors.danger },
};

export type InputRef = React.ComponentRef<typeof TextInput>;

export function Input({
  icon,
  prefix,
  end,
  invalid,
  style,
  ref,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  icon?: React.ReactNode;
  prefix?: string;
  end?: React.ReactNode;
  invalid?: boolean;
  ref?: React.Ref<InputRef>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, focused && { borderColor: colors.forest }, invalid && { borderColor: colors.danger }]}>
      {icon ? <View style={styles.fieldIcon}>{icon}</View> : null}
      {prefix ? <T style={styles.prefix}>{prefix}</T> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.muted}
        style={[styles.input, fontFor(), style]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {end}
    </View>
  );
}

export function Card({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.card, style]} />;
}

export function Alert({ tone = "danger", children }: { tone?: "danger" | "info" | "warning"; children: React.ReactNode }) {
  const palette = {
    danger: { bg: colors.dangerBg, fg: colors.danger },
    info: { bg: colors.brand50, fg: colors.forest },
    warning: { bg: colors.warningBg, fg: colors.warning },
  }[tone];
  return (
    <View accessibilityRole="alert" style={[styles.alert, { backgroundColor: palette.bg }]}>
      <T style={{ color: palette.fg, fontSize: 14, lineHeight: 20 }}>{children}</T>
    </View>
  );
}

export function Avatar({ initials, size = 40, dark }: { initials: string; size?: number; dark?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: dark ? colors.night : colors.brand50,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T style={{ fontSize: size * 0.32, fontWeight: "700", color: dark ? "#fff" : colors.forest }}>{initials}</T>
    </View>
  );
}

export function StatusPill({ tone, label }: { tone: "success" | "warning" | "neutral"; label: string }) {
  const p = {
    success: { bg: colors.brand50, fg: colors.success, dot: colors.leaf },
    warning: { bg: colors.warningBg, fg: colors.warning, dot: colors.gold },
    neutral: { bg: colors.subtle, fg: colors.muted, dot: colors.lineStrong },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: p.bg }]}>
      <View style={[styles.dot, { backgroundColor: p.dot }]} />
      <T style={{ color: p.fg, fontSize: 12, fontWeight: "700" }}>{label}</T>
    </View>
  );
}

export function initialsOf(first: string, last: string) {
  return `${first.trim().charAt(0)}${last.trim().charAt(0)}`.toUpperCase() || "?";
}

const styles = StyleSheet.create({
  section: { backgroundColor: colors.canvas, borderRadius: 24, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 14, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.subtle },
  sectionIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  question: { gap: 10, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.subtle },
  button: {
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonLabel: { fontSize: 16, fontWeight: "700" },
  field: {
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldIcon: { paddingLeft: 14 },
  prefix: { paddingLeft: 10, fontSize: 16, color: colors.ink, fontWeight: "700" },
  input: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.ink,
    // Web : le cadre du champ porte déjà le focus visuel.
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
  },
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    padding: 16,
    ...shadow.card,
  },
  alert: { borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 10, height: 24 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

/**
 * Section d'un formulaire ou d'une fiche : une carte à elle, un en-tête bien marqué (icône,
 * titre, phrase d'aide), puis ses questions (`Field`) séparées par un trait fin.
 */
export function Section({
  Icon,
  title,
  hint,
  right,
  tone = "default",
  children,
}: {
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  title: string;
  hint?: string;
  right?: React.ReactNode;
  tone?: "default" | "danger";
  children?: React.ReactNode;
}) {
  const danger = tone === "danger";
  return (
    <View style={[styles.section, danger && { borderColor: colors.danger }]}>
      <View style={styles.sectionHead}>
        <View style={[styles.sectionIcon, danger && { backgroundColor: colors.dangerBg }]}>
          <Icon size={20} color={danger ? colors.danger : colors.forest} strokeWidth={2.1} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 18, fontWeight: "600", color: danger ? colors.danger : colors.ink }} accessibilityRole="header">
            {title}
          </T>
          {hint ? <T style={{ fontSize: 13, color: colors.muted, marginTop: 1 }}>{hint}</T> : null}
        </View>
        {right}
      </View>
      {children ? <View>{children}</View> : null}
    </View>
  );
}

/** Une question d'une section : libellé, aide facultative, réponse ; trait fin au-dessus sauf la première. */
export function Field({ label, hint, first, children }: { label: string; hint?: string; first?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.question, first && { borderTopWidth: 0, paddingTop: 4 }]}>
      <T style={{ fontSize: 15, fontWeight: "600" }}>{label}</T>
      {hint ? <T style={{ fontSize: 13, color: colors.muted, marginTop: -4 }}>{hint}</T> : null}
      {children}
    </View>
  );
}
