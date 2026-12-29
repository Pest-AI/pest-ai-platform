/**
 * Lot 46A : données des graphiques de l'accueil (coopérative), tirées du bilan de campagne
 * (`GET /campaigns/{id}/report/`). Tout est calculé ici, les composants ne font que dessiner.
 */

/** Couleur fixe par culture : la couleur suit la culture, jamais son rang. */
const CROP_COLORS: Record<string, string> = {
  riz: "#184429",
  oignon: "#3a9442",
  tomate: "#e8aa17",
  maïs: "#8cc26a",
  mais: "#8cc26a",
  piment: "#b9830a",
  arachide: "#7fc286",
  "pomme de terre": "#55a85d",
  gombo: "#215c2b",
};
/** Pour une culture absente de la liste : ordre fixe, puis « Autres » en gris. */
const SPARE_COLORS = ["#2b7334", "#b0dbb4", "#fcbf3a", "#7a9286"];
export const OTHER_COLOR = "#c5d2c6";

export type Slice = { label: string; value: number; color: string };

function normalize(name: string): string {
  return name.trim().toLowerCase();
}

/** Couleur connue d'une culture (« Riz paddy » comme « Riz »), sinon `undefined`. */
export function knownCropColor(name: string): string | undefined {
  const key = normalize(name);
  return CROP_COLORS[key] ?? CROP_COLORS[key.split(/[\s(]/)[0] ?? key];
}

/** Donne une couleur à chaque culture : la sienne, sinon une couleur de réserve, dans l'ordre. */
function colorer(): (name: string) => string {
  let spare = 0;
  return (name) =>
    knownCropColor(name) ??
    SPARE_COLORS[spare++ % SPARE_COLORS.length] ??
    OTHER_COLOR;
}

type ReportCrop = {
  crop: string;
  area_ha: number;
  expected_kg: number;
  low_kg: number;
  high_kg: number;
  harvested_kg: number;
};

/** Surfaces par culture : les cinq premières, le reste regroupé dans « Autres ». */
export function cropSlices(crops: ReportCrop[], max = 5): Slice[] {
  const sorted = crops
    .filter((c) => c.area_ha > 0)
    .sort((a, b) => b.area_ha - a.area_ha);
  const color = colorer();
  const slices: Slice[] = sorted
    .slice(0, max)
    .map((c) => ({ label: c.crop, value: c.area_ha, color: color(c.crop) }));
  const rest = sorted.slice(max).reduce((sum, c) => sum + c.area_ha, 0);
  if (rest > 0)
    slices.push({ label: "Autres", value: rest, color: OTHER_COLOR });
  return slices;
}

export type ProductionBar = {
  label: string;
  color: string;
  expectedT: number;
  lowT: number;
  highT: number;
  harvestedT: number;
};

const tonnes = (kg: number) => Math.round(kg / 100) / 10;

/** Production attendue par culture (en tonnes), avec la fourchette basse et haute. */
export function productionBars(crops: ReportCrop[]): ProductionBar[] {
  const color = colorer();
  return crops
    .filter((c) => c.expected_kg > 0 || c.harvested_kg > 0)
    .sort((a, b) => b.expected_kg - a.expected_kg)
    .map((c) => ({
      label: c.crop,
      color: color(c.crop),
      expectedT: tonnes(c.expected_kg),
      lowT: tonnes(c.low_kg),
      highT: tonnes(c.high_kg),
      harvestedT: tonnes(c.harvested_kg),
    }));
}

export type PlaceRow = {
  place: string;
  total: number;
  onTime: number;
  late: number;
  remaining: number;
  onTimePct: number;
};

/** Étapes d'itinéraire par village, triées par part faite à temps (la plus faible en bas). */
export function placeRows(
  places: {
    place: string;
    total: number;
    on_time: number;
    late: number;
    remaining: number;
  }[],
): PlaceRow[] {
  return places
    .filter((p) => p.total > 0)
    .map((p) => ({
      place: p.place,
      total: p.total,
      onTime: p.on_time,
      late: p.late,
      remaining: p.remaining,
      onTimePct: Math.round((100 * p.on_time) / p.total),
    }))
    .sort((a, b) => b.onTimePct - a.onTimePct || b.total - a.total);
}

/** Libellé court d'une semaine : « 8 déc. ». */
export function weekLabel(isoDate: string): string {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString(
    "fr-FR",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    },
  );
}

export type Series = { name: string; color: string; values: number[] };

/** Activité terrain : visites et diagnostics par semaine. */
export function weeklySeries(
  weeks: { week_start: string; visits: number; diagnostics: number }[],
): { labels: string[]; series: Series[]; total: number } {
  return {
    labels: weeks.map((w) => weekLabel(w.week_start)),
    series: [
      { name: "Visites", color: "#3a9442", values: weeks.map((w) => w.visits) },
      {
        name: "Diagnostics",
        color: "#e8aa17",
        values: weeks.map((w) => w.diagnostics),
      },
    ],
    total: weeks.reduce((s, w) => s + w.visits + w.diagnostics, 0),
  };
}

/** Pas d'axe « rond » (1, 2, 5 × 10ⁿ) pour au plus `ticks` graduations. */
export function niceMax(
  max: number,
  ticks = 4,
  integer = false,
): { top: number; step: number } {
  if (max <= 0) return { top: ticks, step: 1 };
  // Des comptes (visites, cas) : jamais de demi-graduation.
  if (integer && max <= ticks) return { top: Math.ceil(max), step: 1 };
  const raw = max / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((f) => f * power).find((s) => s >= raw) ?? 10 * power;
  return { top: Math.ceil(max / step) * step, step };
}

/** Nombre au format français, une décimale au plus. */
export function fr(value: number, digits = 1): string {
  return value
    .toLocaleString("fr-FR", { maximumFractionDigits: digits })
    .replace(/\u202f/g, " ");
}
