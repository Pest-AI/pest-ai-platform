/**
 * Lecture du bilan de sol pour l'agent (lot 19F) : titre du résultat, jauges des mesures,
 * étapes avant le semis. Le calcul du bilan reste sur le serveur (seuils de l'agronome).
 */
import type { SoilAssessment } from "./crop-intents";

type Step = SoilAssessment["preparation"][number];
type Param = SoilAssessment["parameters"][number];

/** Étapes avant le semis : celles du bilan, sinon celles des cultures, sans doublon, J-30 d'abord. */
export function prepSteps(a: SoilAssessment, crop?: string): Step[] {
  const pool = crop
    ? (a.crops.find((c) => c.crop.code === crop)?.preparation ?? [])
    : a.preparation.length
      ? a.preparation
      : a.crops.flatMap((c) => c.preparation);
  const seen = new Set<string>();
  const out: Step[] = [];
  for (const s of pool) {
    if (seen.has(s.code)) continue;
    seen.add(s.code);
    out.push(s);
  }
  return out.sort((x, y) => (y.days_before_sowing ?? -1) - (x.days_before_sowing ?? -1));
}

/** « J-30 », « Semis », « Après ». */
export function dayBadge(days: number | null | undefined): string {
  if (days === null || days === undefined) return "Après";
  return days === 0 ? "Semis" : `J-${days}`;
}

/** Titre du résultat, en une ligne, et son ton. */
export function headline(a: SoilAssessment): { title: string; tone: "success" | "warning" | "danger" | "neutral" } {
  if (a.status === "no_measure") return { title: "Pas encore de mesure", tone: "neutral" };
  const bad = a.crops.filter((c) => c.suitability === "unsuitable");
  if (a.crops.length && bad.length === a.crops.length) {
    return { title: "Déconseillé en l'état", tone: "danger" };
  }
  const steps = prepSteps(a).filter((s) => s.days_before_sowing !== null && s.days_before_sowing !== undefined && s.days_before_sowing > 0);
  if (steps.length) {
    return { title: `Prêt après ${steps.length} correction${steps.length > 1 ? "s" : ""}`, tone: "warning" };
  }
  if (a.findings.some((f) => f.severity !== "info")) return { title: "À surveiller", tone: "warning" };
  return { title: "Prêt à semer", tone: "success" };
}

/** Sous-titre : les deux premiers constats (« Sel un peu haut · Sol alcalin »). */
export function findingsLine(a: SoilAssessment): string {
  const order = { critical: 0, warning: 1, info: 2 } as const;
  return [...a.findings]
    .sort((x, y) => order[x.severity] - order[y.severity])
    .slice(0, 2)
    .map((f) => f.title)
    .join(" · ");
}

const num = (v: string | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));

/**
 * Jauge d'une mesure : position de la valeur et bande idéale, de 0 à 1, sur une échelle
 * qui englobe les seuils d'alerte et la valeur (avec une marge). null sans seuils.
 */
export function gauge(p: Param): { pos: number; band: [number, number] } | null {
  const value = num(p.value);
  const lo = num(p.ideal_min);
  const hi = num(p.ideal_max);
  if (value === null || Number.isNaN(value) || lo === null || hi === null) return null;
  const points = [value, lo, hi, num(p.alert_low), num(p.alert_high)].filter((x): x is number => x !== null && !Number.isNaN(x));
  let min = Math.min(...points);
  let max = Math.max(...points);
  const margin = (max - min || Math.abs(max) || 1) * 0.15;
  min -= margin;
  max += margin;
  const at = (x: number) => Math.min(1, Math.max(0, (x - min) / (max - min)));
  return { pos: at(value), band: [at(lo), at(hi)] };
}

/** Couleur d'état d'une mesure. */
export function stateTone(state: string): "success" | "warning" | "danger" | "neutral" {
  if (state === "ideal") return "success";
  if (state.startsWith("watch")) return "warning";
  if (state.startsWith("critical")) return "danger";
  return "neutral";
}

/** Date du semis prévu la plus proche parmi les cultures (« 20 janv. »), ou null. */
export function nextSowing(a: SoilAssessment): string | null {
  const dates = a.crops.map((c) => c.planned_sowing_date).filter((d): d is string => Boolean(d)).sort();
  const first = dates[0];
  return first ? new Date(`${first}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : null;
}
