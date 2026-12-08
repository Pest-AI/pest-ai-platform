/** Petits formats d'affichage partagés (lot 19). */

/** Temps écoulé, court : « à l'instant », « 20 min », « 3 h », « 2 j ». */
export function ago(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (min < 1) return "à l'instant";
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} j`;
}

/** Surface en hectares, à la française : « 0,52 ha », « 12,5 ha ». */
export function hectares(m2: number): string {
  const ha = m2 / 10000;
  return `${ha.toLocaleString("fr-FR", { maximumFractionDigits: ha < 10 ? 2 : 1 })} ha`;
}
