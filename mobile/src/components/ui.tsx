/** Composants de base de l'app terrain (direction « Moderne »). */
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
  View,
  type ViewProps,
} from "react-native";

import { colors, fonts, radius, shadow, weightFamily } from "@/theme";

/**
 * Texte de l'app. La graisse demandée (`fontWeight`) choisit le fichier de police Geist
 * correspondant : sur téléphone, une police personnalisée n'a pas de gras simulé.
 */
export function T({ style, mono, ...props }: TextProps & { mono?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {};
  const family = mono ? fonts.mono : (weightFamily[String(flat.fontWeight ?? "500")] ?? fonts.sans);
  return <Text {...props} style={[{ color: colors.ink }, flat, { fontFamily: family, fontWeight: undefined }]} />;
}

type Variant = "primary" | "gold" | "secondary" | "ghost" | "danger";

export function Button({
  label,
  variant = "primary",
  loading,
  icon,
  trailing,
  disabled,
  style,
  ...props
}: PressableProps & { label: string; variant?: Variant; loading?: boolean; icon?: React.ReactNode; trailing?: React.ReactNode }) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      style={(state) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border },
        state.pressed && { transform: [{ scale: 0.98 }] },
        (disabled || loading) && { opacity: 0.5 },
        typeof style === "function" ? style(state) : style,
      ]}
      {...props}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon}
      <T style={[styles.buttonLabel, { color: v.fg }]}>{label}</T>
      {loading ? null : trailing}
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.forest, fg: "#fff", border: colors.forest },
  gold: { bg: colors.gold, fg: colors.deep, border: colors.gold },
  secondary: { bg: colors.canvas, fg: colors.ink, border: colors.line },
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
    <View style={[styles.field, focused && styles.fieldFocused, invalid && { borderColor: colors.danger }]}>
      {icon ? <View style={styles.fieldIcon}>{icon}</View> : null}
      {prefix ? <T style={styles.prefix}>{prefix}</T> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.muted}
        style={[styles.input, { fontFamily: fonts.sans }, style]}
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
        backgroundColor: dark ? colors.gold : colors.subtle,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T style={{ fontSize: size * 0.36, fontWeight: "600", color: dark ? colors.deep : colors.forest }}>{initials}</T>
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
      <T style={{ color: p.fg, fontSize: 12, fontWeight: "600" }}>{label}</T>
    </View>
  );
}

/** Titre de section : 15 px semi-gras, sobre (les écrans ne crient pas). */
export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
      <T style={{ fontSize: 15, fontWeight: "600" }} accessibilityRole="header">
        {children}
      </T>
      {action}
    </View>
  );
}

/**
 * Liste groupée (style réglages iOS) : un seul bloc blanc, lignes séparées par un filet.
 * Chaque enfant direct est une ligne.
 */
export function Group({ children, style }: { children: React.ReactNode; style?: ViewProps["style"] }) {
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={[styles.group, style]}>
      {rows.map((row, i) => (
        <View key={i} style={i > 0 ? styles.groupLine : undefined}>
          {row as React.ReactNode}
        </View>
      ))}
    </View>
  );
}

export function initialsOf(first: string, last: string) {
  return `${first.trim().charAt(0)}${last.trim().charAt(0)}`.toUpperCase() || "?";
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonLabel: { fontSize: 16, fontWeight: "600" },
  field: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldFocused: { borderColor: colors.forest, borderWidth: 1.5 },
  fieldIcon: { paddingLeft: 14 },
  prefix: { paddingLeft: 10, fontSize: 16, color: colors.ink, fontWeight: "600" },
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
  group: { backgroundColor: colors.canvas, borderRadius: radius.lg, overflow: "hidden", ...shadow.card },
  groupLine: { borderTopWidth: 1, borderTopColor: colors.subtle },
  alert: { borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 9, height: 24 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
