/**
 * Tournée du jour (lot 19E) : ordre de passage le plus court (plus proche voisin, depuis la
 * position de l'agent si elle est connue) et lien d'itinéraire Google Maps à plusieurs arrêts.
 */
import { type Position, distanceM } from "./geo";

export type Stop = { id: string; centroid: Position | null };

/** Ordre de passage : toujours l'arrêt le plus proche du précédent. Sans position : arrêts sans
 * coordonnées gardés à la fin, dans l'ordre reçu. */
export function orderStops<T extends Stop>(stops: T[], start: Position | null): T[] {
  const located = stops.filter((s) => s.centroid);
  const rest = stops.filter((s) => !s.centroid);
  const out: T[] = [];
  let here = start ?? located[0]?.centroid ?? null;
  const left = [...located];
  while (left.length) {
    let best = 0;
    if (here) {
      let d = Infinity;
      left.forEach((s, i) => {
        const dist = distanceM(here as Position, s.centroid as Position);
        if (dist < d) {
          d = dist;
          best = i;
        }
      });
    }
    const [next] = left.splice(best, 1);
    if (!next) break;
    out.push(next);
    here = next.centroid;
  }
  return [...out, ...rest];
}

/** Longueur de la tournée à vol d'oiseau, en mètres (départ compris s'il est connu). */
export function tourLength(stops: Stop[], start: Position | null): number {
  let total = 0;
  let here = start;
  for (const s of stops) {
    if (!s.centroid) continue;
    if (here) total += distanceM(here, s.centroid);
    here = s.centroid;
  }
  return total;
}

const ll = ([lon, lat]: Position) => `${lat.toFixed(6)},${lon.toFixed(6)}`;

/** Itinéraire Google Maps : dernier arrêt en destination, les autres en étapes (9 au plus). */
export function tourUrl(stops: Stop[], start: Position | null): string | null {
  const pts = stops.map((s) => s.centroid).filter(Boolean) as Position[];
  if (!pts.length) return null;
  const dest = pts[pts.length - 1] as Position;
  const ways = pts.slice(0, -1).slice(0, 9);
  const params = [`api=1`, `destination=${ll(dest)}`, `travelmode=driving`];
  if (start) params.push(`origin=${ll(start)}`);
  if (ways.length) params.push(`waypoints=${ways.map(ll).join("%7C")}`);
  return `https://www.google.com/maps/dir/?${params.join("&")}`;
}
