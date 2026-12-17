/**
 * Cultures prévues et bilan de sol avant semis (lot 16). Les règles du bilan tournent sur le
 * serveur (seuils tenus par l'agronome) ; l'app envoie les cultures prévues, même sans réseau,
 * et affiche le bilan quand il est disponible.
 */
import type { components } from "./schema";

type S = components["schemas"];
export type SoilAssessment = S["SoilAssessment"];
export type SoilCropVerdict = S["SoilCropVerdict"];

/** Culture choisie à l'enrôlement : code, saison (facultative), semis prévu (facultatif). */
export type CropPlan = { crop: string; season: string; sowing: string };

export function togglePlan(plans: CropPlan[], crop: string): CropPlan[] {
  return plans.some((p) => p.crop === crop) ? plans.filter((p) => p.crop !== crop) : [...plans, { crop, season: "", sowing: "" }];
}

export function updatePlan(plans: CropPlan[], crop: string, patch: Partial<CropPlan>): CropPlan[] {
  return plans.map((p) => (p.crop === crop ? { ...p, ...patch } : p));
}

/** Corps envoyé à l'API (`crop_intents` à l'enrôlement, `crops` ensuite). */
export function intentsBody(plans: CropPlan[]) {
  return plans.map((p) => ({
    crop: p.crop,
    season_type: p.season,
    planned_sowing_date: /^\d{4}-\d{2}-\d{2}$/.test(p.sowing) ? p.sowing : null,
  }));
}

export const SUITABILITY: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  suitable: { label: "Adaptée", tone: "success" },
  conditional: { label: "Adaptée sous conditions", tone: "warning" },
  unsuitable: { label: "Déconseillée en l'état", tone: "danger" },
  unknown: { label: "À évaluer", tone: "neutral" },
};

export const STATE_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  ideal: "success",
  watch_low: "warning",
  watch_high: "warning",
  critical_low: "danger",
  critical_high: "danger",
  unknown: "neutral",
};

/** « 30 jours avant le semis », « Au semis », « Après chaque correction ». */
export function whenLabel(days: number | null | undefined, due?: string | null): string {
  const date = due ? ` (${new Date(`${due}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})` : "";
  if (days === null || days === undefined) return "Après chaque correction";
  if (days === 0) return `Au semis${date}`;
  return `${days} jours avant le semis${date}`;
}
