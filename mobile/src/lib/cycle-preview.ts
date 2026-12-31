/**
 * Nouveau cycle (ADR-0012) : corps envoyé au serveur, identique pour l'enregistrement et pour les
 * prévisions (`POST /crop-cycles/preview/` : date de récolte, surface libre, rendement prévu).
 */
import type { components } from "./schema";

export type CyclePreview = components["schemas"]["CyclePreview"];

/** Choix « Locale / inconnue » dans la liste des variétés. */
export const UNKNOWN_VARIETY = "unknown";

export type CycleForm = {
  parcel: string;
  crop: string;
  variety: string;
  /** La culture a des variétés validées : il faut en choisir une (ou « inconnue »). */
  hasVarieties: boolean;
  unit: string;
  campaign: string;
  sown: "yes" | "no" | "";
  date: string;
  area: string;
  seed: string;
  planting: string;
  previous: string;
  intercropped: boolean;
};

export function cyclePayload(f: CycleForm) {
  const areaValue = Number(f.area.replace(/\s/g, "").replace(",", "."));
  const known = f.variety && f.variety !== UNKNOWN_VARIETY ? f.variety : null;
  return {
    parcel: f.parcel,
    declared_crop: f.crop,
    variety: known,
    variety_unknown: !known && (f.variety === UNKNOWN_VARIETY || !f.hasVarieties),
    cultivation_unit: f.unit || null,
    campaign: f.campaign || null,
    status: f.sown === "yes" ? "in_progress" : "planned",
    sowing_date: f.sown === "yes" && f.date ? f.date : null,
    planned_sowing_date: f.sown === "no" && f.date ? f.date : null,
    declared_area_m2: f.area.trim() && areaValue > 0 ? areaValue.toFixed(2) : null,
    seed_source: f.seed,
    planting_method: f.planting,
    previous_crop: f.previous && f.previous !== "fallow" ? f.previous : null,
    previous_fallow: f.previous === "fallow",
    intercropped: f.intercropped,
  };
}

/** « 0,35 ha » ; moins d'un hectare reste en hectares (unité des agents de la Vallée). */
export function formatHa(m2: number | string): string {
  const ha = Number(m2) / 10000;
  return `${ha.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, "\u00a0")} ha`;
}
