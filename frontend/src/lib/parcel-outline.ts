/**
 * Contour d'une parcelle dessiné en SVG (fiche AgroID de la console, lot 24G) : projection
 * simple (longitude × cos(latitude)), suffisante à l'échelle d'un champ, cadrée dans un carré.
 */
type Ring = [number, number][];

function rings(geometry: unknown): Ring[] {
  const g = geometry as { type?: string; coordinates?: unknown } | null;
  if (!g?.coordinates) return [];
  if (g.type === "Polygon") return g.coordinates as Ring[];
  if (g.type === "MultiPolygon") return (g.coordinates as Ring[][]).flat();
  return [];
}

/** Chemin SVG (attribut d) dans un carré de `size` avec une marge, ou null sans contour. */
export function outlinePath(
  geometry: unknown,
  size = 200,
  margin = 12,
): string | null {
  const all = rings(geometry);
  const points = all.flat();
  if (points.length < 3) return null;
  const lat0 = points.reduce((s, p) => s + p[1], 0) / points.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = points.map((p) => p[0] * k);
  const ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (size - 2 * margin) / span;
  const offX = margin + (size - 2 * margin - (maxX - minX) * scale) / 2;
  const offY = margin + (size - 2 * margin - (maxY - minY) * scale) / 2;
  const fmt = (n: number) => Math.round(n * 10) / 10;
  return all
    .map(
      (ring) =>
        ring
          .map(
            ([lon, lat], i) =>
              `${i ? "L" : "M"}${fmt(offX + (lon * k - minX) * scale)} ${fmt(offY + (maxY - lat) * scale)}`,
          )
          .join(" ") + " Z",
    )
    .join(" ");
}
