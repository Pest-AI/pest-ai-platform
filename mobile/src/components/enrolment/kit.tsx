/**
 * Briques des écrans d'enrôlement (lot 19F) : champs à icône, pastilles et tuiles à choisir,
 * interrupteur, étiquettes. Grandes zones à toucher, peu de texte.
 */
import type { LucideIcon } from "lucide-react-native";
import { Check, Lock } from "lucide-react-native";
import type * as React from "react";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";

import { T } from "@/components/ui";

/** Icône Lucide ou illustration (cultures) : mêmes propriétés. */
export type IconLike = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
import { colors, fonts, shadow } from "@/theme";

/** Étiquette d'un groupe de choix. */
export function Label({ children, Icon }: { children: string; Icon?: LucideIcon }) {
  return (
    <View style={styles.labelRow}>
      {Icon ? <Icon size={15} color={colors.muted} strokeWidth={2.2} /> : null}
      <T style={styles.label}>{children}</T>
    </View>
  );
}

/** Champ blanc arrondi : icône verte, petite étiquette au-dessus de la saisie. */
export function IconField({
  Icon,
  label,
  end,
  invalid,
  ...input
}: TextInputProps & { Icon: LucideIcon; label: string; end?: React.ReactNode; invalid?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, focused && styles.fieldFocus, invalid && { borderColor: colors.danger }]}>
      <Icon size={22} color={colors.leaf} strokeWidth={2} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={styles.fieldLabel}>{label}</T>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#8A9AA6"
          {...input}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.fieldInput, input.style]}
        />
      </View>
      {end}
    </View>
  );
}

/** Pastilles : un choix (ou plusieurs avec `multi`). */
export function ChipPick<V extends string>({
  options,
  value,
  onChange,
  label,
  multi,
  clearable = true,
  height = 44,
}: {
  options: readonly (readonly [V, string])[];
  value: V | V[] | "";
  onChange: (v: V | "") => void;
  label: string;
  multi?: boolean;
  clearable?: boolean;
  height?: number;
}) {
  const on = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={styles.wrap} accessibilityRole={multi ? undefined : "radiogroup"} accessibilityLabel={label}>
      {options.map(([v, text]) => {
        const sel = on(v);
        return (
          <Pressable
            key={v}
            onPress={() => onChange(sel && (clearable || multi) ? (multi ? v : "") : v)}
            accessibilityRole={multi ? "checkbox" : "radio"}
            accessibilityState={multi ? { checked: sel } : { selected: sel }}
            style={({ pressed }) => [styles.chip, { height }, sel && styles.chipOn, pressed && { opacity: 0.85 }]}
          >
            <T style={[styles.chipText, sel && { color: "#fff" }]}>{text}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export type TileOption<V extends string> = readonly [V, string, IconLike];

/** Tuiles à icône sur une grille (`columns` par ligne). */
export function TilePick<V extends string>({
  options,
  value,
  onChange,
  label,
  columns = 3,
  height = 76,
  check,
  iconSize = 24,
}: {
  options: readonly TileOption<V>[];
  value: V | V[] | "";
  onChange: (v: V) => void;
  label: string;
  columns?: number;
  height?: number;
  /** Coche en coin quand la tuile est choisie (choix multiples). */
  check?: boolean;
  /** Taille de l'icône (plus grande pour les illustrations de cultures). */
  iconSize?: number;
}) {
  const multi = Array.isArray(value);
  const on = (v: V) => (multi ? (value as V[]).includes(v) : value === v);
  return (
    <View style={styles.grid} accessibilityLabel={label}>
      {options.map(([v, text, Icon]) => {
        const sel = on(v);
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            accessibilityRole={multi ? "checkbox" : "radio"}
            accessibilityState={multi ? { checked: sel } : { selected: sel }}
            accessibilityLabel={text}
            style={({ pressed }) => [
              styles.tile,
              { height, width: `${100 / columns - 3}%` as `${number}%` },
              sel && styles.tileOn,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Icon size={iconSize} color={colors.forest} strokeWidth={1.9} />
            <T style={[styles.tileText, sel && { color: colors.forest }]} numberOfLines={2}>
              {text}
            </T>
            {check && sel ? (
              <View style={styles.tick}>
                <Check size={12} color="#fff" strokeWidth={3} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Tuiles grisées « bientôt » (cultures pas encore suivies). */
export function SoonTiles({ items, iconSize = 22 }: { items: readonly (readonly [string, IconLike])[]; iconSize?: number }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.labelRow}>
        <Lock size={15} color="#8A9AA6" strokeWidth={2.2} />
        <T style={[styles.label, { color: "#8A9AA6" }]}>Bientôt</T>
      </View>
      <View style={styles.grid}>
        {items.map(([text, Icon]) => (
          <View key={text} style={[styles.soon]} accessibilityLabel={`${text} : bientôt`} aria-disabled>
            <View style={{ opacity: 0.45 }}>
              <Icon size={iconSize} color="#8A9AA6" strokeWidth={1.8} />
            </View>
            <T style={styles.soonText} numberOfLines={2}>
              {text}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Interrupteur (vert : oui). `locked` : toujours oui (accord obligatoire). */
export function Toggle({ value, onChange, label, locked }: { value: boolean; onChange: (v: boolean) => void; label: string; locked?: boolean }) {
  return (
    <Pressable
      onPress={() => !locked && onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: locked }}
      hitSlop={8}
      style={[styles.switch, { backgroundColor: value ? colors.leaf : "#C9D6CF" }, locked && { opacity: 0.9 }]}
    >
      <View style={[styles.knob, { left: value ? 25 : 5 }]} />
    </Pressable>
  );
}

/** Carte blanche arrondie, ligne icône + texte + action. */
export function RowCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  label: { fontSize: 16, fontWeight: "600", color: colors.ink },
  field: {
    minHeight: 60,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadow.card,
  },
  fieldFocus: { borderColor: colors.leaf },
  fieldLabel: { fontSize: 13, fontWeight: "500", color: colors.muted },
  fieldInput: {
    fontSize: 17,
    fontFamily: fonts.bold,
    color: colors.ink,
    paddingVertical: 2,
    paddingHorizontal: 0,
    minWidth: 0,
    // Pas de cadre bleu du navigateur : le cadre vert du champ suffit.
    outlineStyle: "none",
  } as object,
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  chipOn: { backgroundColor: colors.forest },
  chipText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    flexGrow: 1,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadow.card,
  },
  // Choisie : fond vert clair et bord vert (les illustrations restent lisibles).
  tileOn: { backgroundColor: colors.brand50, borderColor: colors.forest },
  tileText: { fontSize: 14, fontWeight: "500", color: colors.ink, textAlign: "center" },
  tick: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  soon: {
    flexGrow: 1,
    width: "22%",
    height: 84,
    borderRadius: 18,
    backgroundColor: "#EDF1EE",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  soonText: { fontSize: 12, fontWeight: "500", color: "#8A9AA6", textAlign: "center", lineHeight: 14 },
  switch: { width: 54, height: 34, borderRadius: 999 },
  knob: { position: "absolute", top: 5, width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 72,
    borderRadius: 22,
    backgroundColor: colors.canvas,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
    ...shadow.card,
  },
});
