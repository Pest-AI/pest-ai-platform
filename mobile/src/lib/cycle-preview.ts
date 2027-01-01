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
  /** Surface cultivée en hectares, saisie par l'agent (« 0,5 ») ; vide : toute la parcelle. */
  area: string;
  seed: string;
  planting: string;
  previous: string;
  intercropped: boolean;
};

/** « 0,5 » (ha) → 5000 m² ; vide, illisible ou nul : null. */
export function haToM2(value: string): number | null {
  const ha = Number(value.replace(/\s/g, "").replace(",", "."));
  return value.trim() && Number.isFinite(ha) && ha > 0 ? Math.round(ha * 10000 * 100) / 100 : null;
}

/** 5000 m² → « 0,5 » (saisie en hectares, virgule décimale, 2 décimales au plus). */
export function m2ToHaInput(m2: number): string {
  return String(Math.round((m2 / 10000) * 100) / 100).replace(".", ",");
}

export type AreaBar = {
  /** Parts de la barre (0 à 1) : autres cycles, ce cycle, libre après ce cycle. */
  used: number;
  cycle: number;
  free: number;
  /** Hectares libres avant ce cycle, et restants après (négatif : dépassement). */
  freeM2: number;
  leftM2: number;
  capacityM2: number;
  exceeds: boolean;
};

/** Barre de surface de la parcelle (ou de l'unité) à partir des prévisions du serveur. */
export function areaBar(area: CyclePreview["area"] | null | undefined, cycleM2: number | null): AreaBar | null {
  if (!area || area.capacity_m2 === null || Number(area.capacity_m2) <= 0) return null;
  const capacity = Number(area.capacity_m2);
  const used = Math.min(Number(area.used_m2), capacity);
  const free = Math.max(capacity - used, 0);
  const mine = cycleM2 ?? (area.cycle_m2 !== null ? Number(area.cycle_m2) : 0);
  const shown = Math.min(mine, free);
  return {
    used: used / capacity,
    cycle: shown / capacity,
    free: Math.max(free - shown, 0) / capacity,
    freeM2: free,
    leftM2: free - mine,
    capacityM2: capacity,
    exceeds: area.exceeds,
  };
}

export function cyclePayload(f: CycleForm) {
  const areaM2 = haToM2(f.area);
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
    declared_area_m2: areaM2 !== null ? areaM2.toFixed(2) : null,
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
