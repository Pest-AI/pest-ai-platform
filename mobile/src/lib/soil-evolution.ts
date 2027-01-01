/**
 * Suivi du sol (2027) : comparer un relevé au précédent, paramètre par paramètre, et lister
 * les étapes de l'itinéraire technique faites entre les deux (fumure, lessivage, urée…).
 * Tout est calculé sur le téléphone, à partir des relevés et du paquet des itinéraires.
 */
import type { Pack } from "./itinerary";
import type { components } from "./schema";

type S = components["schemas"];
export type SoilTestRow = S["SoilTest"];
/** Plage idéale d'un paramètre (bilan de sol), quand l'agronome l'a définie. */
export type Ideal = { min: number | null; max: number | null };

export type Trend = "better" | "worse" | "up" | "down" | "same";

export type EvolutionRow = {
  code: string;
  label: string;
  unit: string;
  before: number;
  after: number;
  /** Écart signé (après − avant). */
  delta: number;
  trend: Trend;
};

const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));

/** Distance à la plage idéale (0 dans la plage). */
function gap(v: number, ideal: Ideal): number {
  if (ideal.min !== null && v < ideal.min) return ideal.min - v;
  if (ideal.max !== null && v > ideal.max) return v - ideal.max;
  return 0;
}

/**
 * Compare deux relevés. Avec une plage idéale, la tendance dit si la valeur s'en rapproche
 * (`better`) ou s'en éloigne (`worse`) ; sans plage, seulement si elle monte ou descend.
 * Un écart de moins de 2 % (ou nul) compte comme stable.
 */
export function compareTests(current: SoilTestRow, previous: SoilTestRow, ideals: Record<string, Ideal> = {}): EvolutionRow[] {
  const before = new Map(previous.values.map((v) => [v.parameter, v]));
  const rows: EvolutionRow[] = [];
  for (const v of current.values) {
    const old = before.get(v.parameter);
    const a = num(v.value);
    const b = num(old?.value);
    if (a === null || b === null || Number.isNaN(a) || Number.isNaN(b)) continue;
    const delta = Math.round((a - b) * 1000) / 1000;
    const small = Math.abs(delta) <= Math.max(Math.abs(b) * 0.02, 0);
    let trend: Trend = small ? "same" : delta > 0 ? "up" : "down";
    const ideal = ideals[v.parameter];
    if (!small && ideal && (ideal.min !== null || ideal.max !== null)) {
      const g0 = gap(b, ideal);
      const g1 = gap(a, ideal);
      trend = g1 < g0 ? "better" : g1 > g0 ? "worse" : g1 === 0 ? "same" : trend;
    }
    rows.push({ code: v.parameter, label: v.label, unit: v.unit, before: b, after: a, delta, trend });
  }
  return rows;
}

/** Plages idéales tirées du bilan de sol (paramètres `ideal_min` / `ideal_max`). */
export function idealsOf(params: { code: string; ideal_min: string | null; ideal_max: string | null }[] | undefined): Record<string, Ideal> {
  const out: Record<string, Ideal> = {};
  for (const p of params ?? []) out[p.code] = { min: num(p.ideal_min), max: num(p.ideal_max) };
  return out;
}

export type StepBetween = { title: string; crop: string; done_on: string; key: boolean };

/**
 * Étapes de l'itinéraire faites sur la parcelle entre deux relevés (bornes comprises),
 * de la plus ancienne à la plus récente.
 */
export function stepsBetween(pack: Pack | null, parcelId: string, fromIso: string, toIso: string): StepBetween[] {
  if (!pack) return [];
  const from = fromIso.slice(0, 10);
  const to = toIso.slice(0, 10);
  const out: StepBetween[] = [];
  for (const cycle of pack.cycles) {
    if (cycle.parcel?.id !== parcelId) continue;
    const itinerary = pack.itineraries.find((i) => i.id === cycle.itinerary);
    for (const s of cycle.steps) {
      if (s.status !== "done" || !s.done_on) continue;
      if (s.done_on < from || s.done_on > to) continue;
      const step = itinerary?.steps.find((x) => x.id === s.step);
      out.push({ title: step?.title ?? "Étape", crop: cycle.crop, done_on: s.done_on, key: Boolean(step?.is_key) });
    }
  }
  return out.sort((a, b) => a.done_on.localeCompare(b.done_on));
}

/** Relevé à la date choisie : midi heure locale (pas de minuit qui glisse de jour), ou maintenant. */
export function measuredAt(day: string, now: Date = new Date()): string {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (!day || day >= today) return now.toISOString();
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1, 12, 0, 0).toISOString();
}

/** Nombre de jours entre deux dates (ISO), arrondi. */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
}
