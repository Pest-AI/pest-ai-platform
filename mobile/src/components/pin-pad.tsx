/**
 * Saisie d'un code PIN (lot 19G) : six points et un grand clavier à chiffres. Sur un ordinateur,
 * les touches du clavier fonctionnent aussi. `dark` : sur fond vert (connexion du jour).
 */
import { Delete } from "lucide-react-native";
import type * as React from "react";
import { useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { PIN_LENGTH } from "@/lib/pin";
import { colors } from "@/theme";

export function PinDots({ value, error, dark }: { value: string; error?: boolean; dark?: boolean }) {
  const fill = dark ? colors.gold : colors.forest;
  const empty = dark ? "rgba(255,255,255,0.45)" : "#B7C9BD";
  return (
    <View style={styles.dots} accessibilityRole="text" accessibilityLabel={`${value.length} chiffres sur ${PIN_LENGTH}`}>
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { borderColor: error ? colors.danger : i < value.length ? fill : empty },
            i < value.length && { backgroundColor: fill },
          ]}
        />
      ))}
    </View>
  );
}

export function PinKeypad({
  value,
  onChange,
  onComplete,
  dark,
  disabled,
  extra,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  dark?: boolean;
  disabled?: boolean;
  /** Touche en bas à gauche (empreinte, « Annuler »…). */
  extra?: React.ReactNode;
}) {
  const latest = useRef({ value, onChange, onComplete, disabled });
  latest.current = { value, onChange, onComplete, disabled };

  const press = (k: string) => {
    const { value: v, onChange: change, onComplete: done, disabled: off } = latest.current;
    if (off) return;
    if (k === "del") return change(v.slice(0, -1));
    if (v.length >= PIN_LENGTH) return;
    const next = v + k;
    change(next);
    if (next.length === PIN_LENGTH) done?.(next);
  };

  // Clavier physique (ordinateur, tablette avec clavier).
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ink = dark ? "#fff" : colors.ink;
  const keyBg = dark ? "rgba(255,255,255,0.1)" : colors.canvas;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <View style={styles.pad}>
      {keys.map((k) => (
        <Key key={k} label={k} onPress={() => press(k)} bg={keyBg} ink={ink} disabled={disabled} />
      ))}
      <View style={styles.key}>{extra}</View>
      <Key label="0" onPress={() => press("0")} bg={keyBg} ink={ink} disabled={disabled} />
      <Pressable
        onPress={() => press("del")}
        accessibilityRole="button"
        accessibilityLabel="Effacer le dernier chiffre"
        style={({ pressed }) => [styles.key, pressed && { opacity: 0.6 }]}
      >
        <Delete size={28} color={ink} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

function Key({ label, onPress, bg, ink, disabled }: { label: string; onPress: () => void; bg: string; ink: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.key, { backgroundColor: bg }, pressed && { opacity: 0.6 }, disabled && { opacity: 0.4 }]}
    >
      <T style={{ fontSize: 28, fontWeight: "700", color: ink }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", gap: 14, justifyContent: "center" },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2.5 },
  pad: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, width: "100%", maxWidth: 340, alignSelf: "center" },
  key: { width: "30%", height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
