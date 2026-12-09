/**
 * Diagnostic côté producteur (lot 20C) : champs où il peut photographier, dose « pour tout votre
 * champ » calculée sur la dose de l'agronome, étapes de la demande. Règles sans écran.
 */
import type { Eligibility } from "./eligibility";
import type { Pack } from "./itinerary";

export type DiseaseParcel = {
  id: string;
  agroid: string;
  name: string;
  crop: string;
  cropCode: string;
  /** Cycle de son espace personnel (sinon la culture suffit). */
  cycle: string | null;
  allowed: boolean;
  message: string;
};

/** Ses champs, ceux où le diagnostic est ouvert d'abord. */
export function maladieParcels(elig: Eligibility | null, fields: Pack | null): DiseaseParcel[] {
  const rows = (elig?.parcels ?? []).filter((r) => r.reason !== "no_cycle");
  return rows
    .map((r) => {
      const cycle = fields?.cycles.find((c) => c.parcel.id === r.parcel.id && c.status === "in_progress") ?? fields?.cycles.find((c) => c.parcel.id === r.parcel.id);
      return {
        id: r.parcel.id,
        agroid: r.parcel.agroid,
        name: cycle?.unit || r.parcel.local_name || r.parcel.agroid,
        crop: r.crop || cycle?.crop || "",
        cropCode: cycle?.crop_code ?? "",
        cycle: cycle && cycle.editable ? cycle.id : null,
        allowed: r.allowed,
        message: r.message,
      };
    })
    .sort((a, b) => Number(b.allowed) - Number(a.allowed));
}

const UNITS: Record<string, [string, string]> = {
  l: ["litre", "litres"],
  ml: ["millilitre", "millilitres"],
  kg: ["kilo", "kilos"],
  g: ["gramme", "grammes"],
};

const fr = (n: number, max = 2) => n.toLocaleString("fr-FR", { maximumFractionDigits: max });

/**
 * Quantité pour tout le champ à partir de la dose de l'agronome quand elle est « par hectare »
 * (« 1 L/ha », « 2,5 kg / ha »). null si la dose n'est pas de cette forme : on affiche alors la
 * dose telle quelle, sans calcul.
 */
export function doseForField(dose: string, areaHa: number | null | undefined): string | null {
  if (!areaHa || areaHa <= 0) return null;
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(l|ml|kg|g)\s*\/\s*ha\b/i.exec(dose);
  if (!m) return null;
  const value = Number((m[1] ?? "").replace(",", ".")) * areaHa;
  const unit = UNITS[(m[2] ?? "").toLowerCase()];
  if (!unit || !Number.isFinite(value) || value <= 0) return null;
  // Petites quantités : passer aux millilitres ou aux grammes.
  if ((m[2] ?? "").toLowerCase() === "l" && value < 0.1) return `${fr(Math.round(value * 1000))} millilitres`;
  if ((m[2] ?? "").toLowerCase() === "kg" && value < 0.1) return `${fr(Math.round(value * 1000))} grammes`;
  const rounded = value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
  return `${fr(rounded, 1)} ${rounded <= 1 ? unit[0] : unit[1]}`;
}

export type TrackItem = { label: string; state: "done" | "now" | "next" };

/** Photo, Analyse, Agronome, Réponse : où en est la demande. */
export function diagnosticTrack(status: string): TrackItem[] {
  const analysing = status === "queued" || status === "analysing";
  const answered = status === "validated" || status === "rejected";
  return [
    { label: "Photo", state: "done" },
    { label: "Analyse", state: analysing ? "now" : "done" },
    { label: "Agronome", state: answered ? "done" : analysing ? "next" : "now" },
    { label: "Réponse", state: answered ? "done" : "next" },
  ];
}
