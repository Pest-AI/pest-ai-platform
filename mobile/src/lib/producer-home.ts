/** Accueil du producteur (lot 20A) : règles sans écran, testées à part. */
import { SEASONS } from "./agriculture";
import { seasonForMonth } from "./pilot-crops";

/** Ciel d'après le code météo WMO : soleil, nuages, pluie ou orage. */
export function sky(code: number | null | undefined): "sun" | "cloud" | "rain" | "storm" {
  if (code == null || code <= 1) return "sun";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return "cloud";
}

/** Saison en cours (« Contre-saison froide »). */
export function seasonNow(today: Date): string {
  const key = seasonForMonth(today.getMonth() + 1);
  return SEASONS[key] ?? "";
}

/** Le conseil à mettre en avant : un urgent d'abord, sinon le premier. */
export function adviceOfDay<T extends { urgent: boolean }>(items: T[]): T | null {
  return items.find((i) => i.urgent) ?? items[0] ?? null;
}

/** Pourcentage arrondi, ou « — ». */
export const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)} %`);
/** Vent en km/h arrondi, ou « — ». */
export const kmh = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)}`);
