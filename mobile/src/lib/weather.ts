/** Météo (lot 5) : mise en forme des valeurs de l'API (aucune valeur estimée ici). */

export type WeatherDay = {
  day: string;
  rain_mm: number | null;
  tmax_c: number | null;
  tmin_c: number | null;
  humidity_pct: number | null;
  rain_chance_pct: number | null;
};

const fr = (n: number, digits = 1) =>
  n.toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });

export function mm(n: number | null | undefined): string {
  return n === null || n === undefined ? "—" : `${fr(n)} mm`;
}

export function deg(n: number | null | undefined): string {
  return n === null || n === undefined ? "—" : `${fr(n, 0)} °C`;
}

/** Hauteur de barre en % : échelle au moins 10 mm, pour qu'une petite pluie reste petite. */
export function rainHeights(days: WeatherDay[]): number[] {
  const top = Math.max(10, ...days.map((d) => d.rain_mm ?? 0));
  return days.map((d) =>
    d.rain_mm ? Math.max(4, Math.round((d.rain_mm / top) * 100)) : 0,
  );
}

const WEEKDAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

export function dayLabel(iso: string): { weekday: string; day: string } {
  const d = new Date(`${iso}T12:00:00Z`);
  return {
    weekday: WEEKDAYS[d.getUTCDay()] ?? "",
    day: String(d.getUTCDate()),
  };
}

export function summaryLine(s: {
  days: number;
  rain_total_mm: number | null;
  rain_days: number;
  tmax_avg: number | null;
  tmin_avg: number | null;
  humidity_avg: number | null;
}): string {
  if (!s.days) return "";
  const parts = [
    s.rain_total_mm === null
      ? ""
      : s.rain_total_mm === 0
        ? "pas de pluie"
        : `${mm(s.rain_total_mm)} en ${s.rain_days} jour${s.rain_days > 1 ? "s" : ""} de pluie`,
    s.tmax_avg === null ? "" : `max moyen ${deg(s.tmax_avg)}`,
    s.tmin_avg === null ? "" : `min moyen ${deg(s.tmin_avg)}`,
    s.humidity_avg === null ? "" : `humidité ${fr(s.humidity_avg, 0)} %`,
  ];
  return parts.filter(Boolean).join(" · ");
}
