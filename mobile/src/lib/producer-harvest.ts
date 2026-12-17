/**
 * Récolte du producteur (lot 20E) : il compte en sacs (ou en kilos), on enregistre aussi les
 * kilos ; la date se choisit parmi aujourd'hui, hier, avant-hier.
 */
export type HarvestUnit = { code: string; label: string; short: string; kg: number; original: string };

export const HARVEST_UNITS: HarvestUnit[] = [
  { code: "bag50", label: "Sacs de 50 kg", short: "sacs", kg: 50, original: "sac de 50 kg" },
  { code: "bag25", label: "Sacs de 25 kg", short: "sacs", kg: 25, original: "sac de 25 kg" },
  { code: "kg", label: "Kilos", short: "kg", kg: 1, original: "kg" },
];

export function unitOf(code: string): HarvestUnit {
  return HARVEST_UNITS.find((u) => u.code === code) ?? (HARVEST_UNITS[0] as HarvestUnit);
}

/** Quantité en kilos (deux décimales au plus). */
export function toKg(quantity: number, unit: string): number {
  return Math.round(Math.max(0, quantity) * unitOf(unit).kg * 100) / 100;
}

/** Pas du bouton + / − : un sac, ou 10 kilos. */
export function stepOf(unit: string): number {
  return unit === "kg" ? 10 : 1;
}

export const DAY_CHOICES = [
  { code: 0, label: "Aujourd'hui" },
  { code: 1, label: "Hier" },
  { code: 2, label: "Avant-hier" },
] as const;

/** Date (AAAA-MM-JJ, heure locale) d'il y a `daysAgo` jours. */
export function dayIso(today: string, daysAgo: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y as number, (m as number) - 1, (d as number) - daysAgo));
  return date.toISOString().slice(0, 10);
}

/** « 1 200 kg », « 1,2 t » au-delà de 10 tonnes. */
export function formatKg(kg: number): string {
  if (kg >= 10000) return `${(kg / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} t`;
  return `${Math.round(kg).toLocaleString("fr-FR")} kg`;
}

/** « 12 sacs de 50 kg » à partir de ce qui a été déclaré, sinon les kilos. */
export function quantityLabel(row: { quantity_kg: string | number; original_quantity?: string | number | null; original_unit?: string }): string {
  const q = row.original_quantity != null ? Number(row.original_quantity) : null;
  if (q != null && row.original_unit && row.original_unit !== "kg") {
    const n = q.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    return `${n} ${q > 1 ? row.original_unit.replace(/^sac /, "sacs ") : row.original_unit}`;
  }
  return formatKg(Number(row.quantity_kg));
}
