/**
 * Pesée de récolte (app agent V2, lot 4) : l'agent compte les sacs, lit le poids total sur la
 * balance, photographie le ticket, puis valide. La pesée part comme une récolte « pesée » du cycle
 * (même file d'envoi que le reste : sans réseau, elle part au retour du réseau).
 */

/** Cycles où une récolte peut être enregistrée (le serveur refuse « prévu » et « abandonné »). */
export const WEIGHABLE = ["in_progress", "harvested"] as const;

export const canWeigh = (status: string) => (WEIGHABLE as readonly string[]).includes(status);

/** Lecture tolérante du poids tapé (« 1 240 », « 1240,5 »). NaN si ce n'est pas un nombre. */
export function parseKg(text: string): number {
  const clean = text.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!clean || !/^\d+(\.\d+)?$/.test(clean)) return Number.NaN;
  return Number(clean);
}

/** Poids moyen d'un sac, ou null si rien à diviser. */
export function perBag(totalKg: number, bags: number): number | null {
  return bags > 0 && totalKg > 0 ? totalKg / bags : null;
}

/** Écart à la récolte prévue, en % arrondi (négatif : moins que prévu). */
export function gapPct(totalKg: number, expectedKg: number | null | undefined): number | null {
  if (!expectedKg || expectedKg <= 0 || !(totalKg > 0)) return null;
  return Math.round(((totalKg - expectedKg) / expectedKg) * 100);
}

/** Au-delà de 25 % d'écart, on invite à vérifier (balance, sacs oubliés, mauvaise parcelle). */
export const GAP_CHECK = 25;

export function gapVerdict(gap: number | null): "normal" | "check" | null {
  if (gap === null) return null;
  return Math.abs(gap) > GAP_CHECK ? "check" : "normal";
}

/** Corps de la récolte envoyée au serveur (`POST /crop-cycles/{cycle}/harvests/`). */
export function harvestPayload(input: { totalKg: number; bags: number; date: string; ticket: boolean }) {
  return {
    harvest_date: input.date,
    quantity_kg: input.totalKg.toFixed(2),
    original_quantity: input.bags > 0 ? input.bags.toFixed(3) : null,
    original_unit: input.bags > 0 ? "sac" : "kg",
    measurement_method: "weighed",
    notes: input.ticket ? "Pesée sur balance, ticket photographié." : "Pesée sur balance.",
  };
}

/** Nombre au format français, sans unité (« 1 240 », « 77,5 »). */
export function frNumber(n: number, digits = 1): string {
  // Espace insécable classique : l'espace fine (U+202F) n'a pas de glyphe dans toutes les polices.
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits }).replace(/[\u202f\u00a0]/g, "\u00a0");
}
