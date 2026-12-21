/** Lot 32 : variétés des cultures (libellés et petites aides, sans appel réseau). */

export type VarietyStatus = "proposed" | "validated" | "retired";
type Tone = "success" | "warning" | "danger" | "neutral";

export const VARIETY_STATUS: Record<VarietyStatus, { label: string; tone: Tone }> = {
  proposed: { label: "À confirmer", tone: "warning" },
  validated: { label: "Validée", tone: "success" },
  retired: { label: "Retirée", tone: "neutral" },
};

export const VARIETY_CROPS = [
  ["rice", "Riz"],
  ["maize", "Maïs"],
  ["chili", "Piment"],
  ["onion", "Oignon"],
  ["tomato", "Tomate"],
] as const;

/** « 105 à 120 jours », « 115 jours », ou null si la source ne le donne pas. */
export function cycleLabel(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null) return min === max ? `${min} jours` : `${min} à ${max} jours`;
  return `${min ?? max} jours`;
}

/** Filtre d'état lu dans l'adresse : à confirmer par défaut tant qu'il en reste. */
export function statusFilter(value: string | undefined): VarietyStatus | "all" {
  return value === "validated" || value === "retired" || value === "all" ? value : "proposed";
}
