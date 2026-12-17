import type { paths } from "@/lib/api/schema";

/** Vue d'ensemble de la console PEST AI : filtres lus dans l'URL, formats. */

export const PERIODS: [string, string][] = [
  ["7", "7 derniers jours"],
  ["30", "30 derniers jours"],
  ["90", "3 derniers mois"],
  ["365", "12 derniers mois"],
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CODE = /^[a-z_]{2,32}$/;

type Query = NonNullable<
  paths["/api/v1/platform/overview/"]["get"]["parameters"]["query"]
>;
export type OverviewFilters = Query & { days: NonNullable<Query["days"]> };

/** Paramètres d'URL (type, org, zone, culture, periode) → requête de l'API. Le reste est ignoré. */
export function overviewFilters(
  params: Record<string, string | undefined>,
): OverviewFilters {
  const pick = (value: string | undefined, pattern: RegExp) =>
    value && pattern.test(value) ? value : undefined;
  const days = Number(params.periode);
  // Valeurs hors liste : l'API les refuse (400) et la page revient à la vue globale.
  return {
    organization_type: pick(params.type, CODE) as Query["organization_type"],
    organization: pick(params.org, UUID),
    zone: pick(params.zone, CODE) as Query["zone"],
    crop: pick(params.culture, CODE),
    days: (PERIODS.some(([v]) => Number(v) === days)
      ? days
      : 30) as OverviewFilters["days"],
  };
}

export function isFiltered(f: OverviewFilters): boolean {
  return Boolean(f.organization_type || f.organization || f.zone || f.crop);
}

/** Délai médian de réponse : « 45 min », « 6 h », « 2,5 j ». */
export function responseTime(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours))
    return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${(hours / 24).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} j`;
}

/** Part en pourcentage entier, « — » si le total est nul. */
export function share(part: number, total: number): string {
  if (!total) return "—";
  return `${Math.round((part / total) * 100)} %`;
}

/** Étiquette courte d'un point de la série : « 23 nov. » ou « nov. 2026 ». */
export function bucketLabel(start: string, bucket: "week" | "month"): string {
  const date = new Date(`${start}T00:00:00Z`);
  return new Intl.DateTimeFormat(
    "fr-FR",
    bucket === "week"
      ? { day: "numeric", month: "short", timeZone: "UTC" }
      : { month: "short", year: "numeric", timeZone: "UTC" },
  ).format(date);
}

/**
 * Avancement vers un objectif fixé à l'ouverture (lot 24D) : « objectif 150 : 30 % ».
 * null sans objectif. Le pourcentage est arrondi et peut dépasser 100.
 */
export function progressToward(
  actual: number,
  target: number | null | undefined,
  unit = "",
): string | null {
  if (!target || target <= 0) return null;
  const pct = Math.round((actual / target) * 100);
  const goal = target.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return `objectif ${goal}${unit ? ` ${unit}` : ""} : ${pct} %`;
}

/** Paramètres d'URL des filtres, pour passer de la vue d'ensemble à la carte (et retour). */
export function filtersQuery(f: OverviewFilters): string {
  const q = new URLSearchParams();
  if (f.organization_type) q.set("type", f.organization_type);
  if (f.organization) q.set("org", f.organization);
  if (f.zone) q.set("zone", f.zone);
  if (f.crop) q.set("culture", f.crop);
  const s = q.toString();
  return s ? `?${s}` : "";
}
