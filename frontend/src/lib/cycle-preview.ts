/**
 * Nouveau cycle (ADR-0012) : corps des prévisions (`POST /crop-cycles/preview/`) et affichage.
 * Même corps que l'enregistrement, pour que l'aperçu dise ce que le serveur décidera.
 */

/** Choix « Locale / inconnue » dans la liste des variétés. */
export const UNKNOWN_VARIETY = "unknown";

export type PreviewForm = {
  parcel: string;
  crop: string;
  variety: string;
  hasVarieties: boolean;
  unit: string;
  campaign: string;
  started: boolean;
  sowing: string;
  planned: string;
  harvest: string;
  area: string;
  intercropped: boolean;
};

const UUID = /^[0-9a-f-]{36}$/i;

export function previewBody(f: PreviewForm) {
  const areaValue = Number(f.area.replace(/\s/g, "").replace(",", "."));
  const known = UUID.test(f.variety) ? f.variety : null;
  return {
    parcel: f.parcel,
    declared_crop: f.crop,
    variety: known,
    variety_unknown: !known && (f.variety === UNKNOWN_VARIETY || !f.hasVarieties),
    cultivation_unit: UUID.test(f.unit) ? f.unit : null,
    campaign: UUID.test(f.campaign) ? f.campaign : null,
    status: (f.started ? "in_progress" : "planned") as "in_progress" | "planned",
    sowing_date: f.started && f.sowing ? f.sowing : null,
    planned_sowing_date: !f.started && f.planned ? f.planned : null,
    expected_harvest_date: f.harvest || null,
    declared_area_m2: f.area.trim() && areaValue > 0 ? areaValue.toFixed(2) : null,
    intercropped: f.intercropped,
  };
}

const fr = (n: number, digits: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: digits }).replace(/[\u202f\u00a0]/g, "\u00a0");

/** « 0,35 ha ». */
export function formatHa(m2: number | string): string {
  return `${fr(Number(m2) / 10000, 2)} ha`;
}

/** « 3 000 kg », « 12,5 t » au-delà de 10 tonnes ; « — » si inconnu. */
export function formatKgFr(kg: number | null | undefined): string {
  if (kg === null || kg === undefined) return "—";
  return kg >= 10000 ? `${fr(kg / 1000, 1)} t` : `${fr(kg, 0)} kg`;
}
