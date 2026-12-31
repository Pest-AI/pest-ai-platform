/**
 * Accueil de l'agent (2027) : carte météo du jour, d'après la météo de la parcelle de la
 * prochaine visite (`/parcels/{id}/weather/`). Conditions du moment si l'abonnement les donne,
 * sinon la prévision du jour. Rien n'est inventé : une valeur absente reste « — ».
 */
import type { components } from "./schema";

export type ParcelWeather = components["schemas"]["ParcelWeather"];

export type TodayWeather = {
  temp: number | null;
  high: number | null;
  low: number | null;
  humidity: number | null;
  rainMm: number | null;
  rainChance: number | null;
  wind: number | null;
  label: string;
  code: number | null;
  /** Conditions relevées à l'instant (sinon : prévision du jour). */
  live: boolean;
};

export function todayWeather(w: ParcelWeather | null | undefined, today: string): TodayWeather | null {
  if (!w || !w.available) return null;
  const day = [...w.forecast, ...w.observed].find((d) => d.day === today) ?? w.forecast[0] ?? null;
  const c = w.current;
  if (!c && !day) return null;
  const temp = c?.temperature_c ?? (day ? (day.tmax_c ?? null) : null);
  return {
    temp,
    high: day?.tmax_c ?? null,
    low: day?.tmin_c ?? null,
    humidity: c?.humidity_pct ?? day?.humidity_pct ?? null,
    rainMm: c?.rain_mm ?? day?.rain_mm ?? null,
    rainChance: day?.rain_chance_pct ?? null,
    wind: c?.wind_kmh ?? null,
    label: c?.label || (day && (day.rain_chance_pct ?? 0) >= 60 ? "Pluie probable" : ""),
    code: c?.weather_code ?? null,
    live: Boolean(c && !c.stale),
  };
}

export type Sky = "clear" | "partly" | "cloudy" | "rain" | "storm";

/** Ciel d'après le code météo WMO (ou la pluie prévue sans code). */
export function skyOf(t: TodayWeather): Sky {
  const code = t.code;
  if (code === null) return (t.rainChance ?? 0) >= 60 || (t.rainMm ?? 0) >= 2 ? "rain" : "partly";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  return "cloudy";
}

/**
 * Repère simple pour les traitements (pulvérisation) : vent fort ou pluie annoncée, on
 * reporte. Seuils prudents, à ajuster par l'équipe agronomique.
 */
export function sprayHint(t: TodayWeather): { ok: boolean; text: string } | null {
  if (t.wind === null && t.rainChance === null && t.rainMm === null) return null;
  if ((t.wind ?? 0) >= 15) return { ok: false, text: "Vent fort : évitez de pulvériser aujourd'hui." };
  if ((t.rainChance ?? 0) >= 60 || (t.rainMm ?? 0) >= 2) return { ok: false, text: "Pluie probable : reportez traitements et épandages." };
  return { ok: true, text: "Peu de vent, pas de pluie annoncée : bon moment pour les traitements." };
}

/** « +34 », « −2 », « — ». */
export function degrees(n: number | null): string {
  if (n === null) return "—";
  const r = Math.round(n);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

/** Salutation selon l'heure : « Bonjour » jusqu'à 18 h, puis « Bonsoir ». */
export function greeting(hour: number): string {
  return hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";
}
