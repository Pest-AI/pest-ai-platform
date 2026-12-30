import { describe, expect, it } from "vitest";
import { gradeCounts, PASSES } from "@/components/film/FilmMap";
import { CENTER, FEATURED, PARCELS, centroid } from "@/components/tour/geo";

type Pt = [number, number];

/** Le point est-il dans l'anneau ? */
function inside([x, y]: Pt, ring: Pt[]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const side = (a: Pt, b: Pt, c: Pt) =>
  Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

describe("parcelles des films", () => {
  it("compte 28 parcelles, sans doublon", () => {
    expect(PARCELS).toHaveLength(28);
    for (const key of ["id", "agroid", "casier", "owner"] as const) {
      expect(new Set(PARCELS.map((p) => p[key])).size).toBe(28);
    }
  });

  it("garde la parcelle d'Aminata", () => {
    expect(PARCELS.filter((p) => p.featured)).toHaveLength(1);
    expect(FEATURED).toMatchObject({
      id: "p9",
      owner: "Aminata Tall",
      agroid: "PAI-SN-CYDQW5EZ",
      casier: "C5",
      crop: "tomate",
      hectares: 1.4,
    });
  });

  it("reste dans le bloc de casiers, contours fermés et repère au centre de la parcelle", () => {
    for (const p of PARCELS) {
      expect(p.ring[0]).toEqual(p.ring[p.ring.length - 1]);
      expect(inside(centroid(p.ring), p.ring)).toBe(true);
      for (const [lon, lat] of p.ring) {
        expect(Math.abs(lon - CENTER[0])).toBeLessThan(0.0036);
        expect(Math.abs(lat - CENTER[1])).toBeLessThan(0.0021);
      }
    }
  });

  it("annonce autant de parcelles en alerte que la carte en colore", () => {
    for (const ndmi of [false, true]) {
      for (let pass = 0; pass < PASSES; pass++) {
        const counts = gradeCounts(ndmi, pass);
        expect(counts.reduce((a, b) => a + b, 0)).toBe(PARCELS.length);
        expect(counts[3]! + counts[4]!).toBeGreaterThan(0);
      }
      const last = gradeCounts(ndmi, PASSES - 1);
      expect(last[3]! + last[4]!).toBe(4);
    }
  });

  it("n'a aucun chevauchement entre deux parcelles", () => {
    PARCELS.forEach((a, i) =>
      PARCELS.slice(i + 1).forEach((b) => {
        const hit =
          a.ring.some((p) => inside(p, b.ring)) ||
          b.ring.some((p) => inside(p, a.ring)) ||
          a.ring
            .slice(1)
            .some((p, k) => b.ring.slice(1).some((q, m) => crosses(a.ring[k]!, p, b.ring[m]!, q)));
        expect(hit, `${a.id} / ${b.id}`).toBe(false);
      }),
    );
  });
});
