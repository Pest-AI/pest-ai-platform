/**
 * Morceaux de l'écran de diagnostic (lot 19C, maquettes « IA fiable », « IA pas sûre »,
 * « Réponse de l'agronome ») : anneau de confiance, gestes en lignes, pistes de l'IA.
 */
import type { LucideIcon } from "lucide-react-native";
import { Check } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { T } from "@/components/ui";
import { colors } from "@/theme";

/** Anneau de confiance de l'IA (pourcentage au centre), sur fond vert. */
export function ConfidenceRing({ value, color, size = 92 }: { value: number; color: string; size?: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const d = (c * Math.max(0, Math.min(100, value))) / 100;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`Confiance de l'IA : ${value} %`}>
      <Svg viewBox="0 0 100 100" width={size} height={size}>
        <Circle cx={50} cy={50} r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={10} />
        <Circle
          cx={50}
          cy={50}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${d} ${c}`}
          transform="rotate(-90 50 50)"
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <T style={{ color: "#fff", fontSize: size * 0.24, fontWeight: "700" }}>{value}%</T>
      </View>
    </View>
  );
}

/** Découpe un conseil (« • geste\n• geste ») en gestes courts, un par ligne. */
export function gestures(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\n+/)
    .map((l) => l.replace(/^[\s•\-–*]+/, "").trim())
    .filter(Boolean);
}

/** Un geste : icône dans un carré vert clair, texte en gras. */
export function GestureRow({ text, Icon, first }: { text: string; Icon: LucideIcon; first?: boolean }) {
  return (
    <View style={[styles.row, !first && styles.line]}>
      <View style={styles.box}>
        <Icon size={20} color={colors.forest} strokeWidth={2} />
      </View>
      <T style={{ flex: 1, fontSize: 15, fontWeight: "700", lineHeight: 21 }}>{text}</T>
    </View>
  );
}

/** Une piste de l'IA : nom, pourcentage, barre. */
export function CandidateBar({ name, value, first }: { name: string; value: number; first?: boolean }) {
  return (
    <View style={[{ paddingVertical: 10 }, !first && styles.line]} accessible accessibilityLabel={`${name} : ${value} %`}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <T style={{ fontSize: 15, fontWeight: "700", flex: 1 }}>{name}</T>
        <T style={{ fontSize: 15, fontWeight: "700", color: colors.muted }}>{value} %</T>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(2, value)}%` }]} />
      </View>
    </View>
  );
}

/** Étape du suivi (envoyé, analyse, agronome), sur fond vert. */
export function TrackStep({ done, title, sub, last }: { done: boolean; title: string; sub?: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ alignItems: "center" }}>
        <View style={[styles.dot, done && { backgroundColor: "#7FD18A" }]}>{done ? <Check size={14} color={colors.night} strokeWidth={3} /> : null}</View>
        {last ? null : <View style={styles.stem} />}
      </View>
      <View style={{ paddingBottom: last ? 0 : 8, flex: 1 }}>
        <T style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>{title}</T>
        {sub ? <T style={{ color: "#A7D3AE", fontSize: 12, fontWeight: "700" }}>{sub}</T> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  box: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.subtle, marginTop: 6, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.gold },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  stem: { flex: 1, width: 2, backgroundColor: "rgba(255,255,255,0.25)", marginVertical: 2, minHeight: 10 },
});
