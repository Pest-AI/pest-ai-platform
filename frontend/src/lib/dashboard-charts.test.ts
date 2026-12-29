import { describe, expect, it } from "vitest";

import {
  OTHER_COLOR,
  cropSlices,
  knownCropColor,
  niceMax,
  placeRows,
  productionBars,
  weekLabel,
  weeklySeries,
} from "./dashboard-charts";

const crop = (name: string, area: number, expectedKg = 0) => ({
  crop: name,
  area_ha: area,
  expected_kg: expectedKg,
  low_kg: expectedKg * 0.8,
  high_kg: expectedKg * 1.2,
  harvested_kg: 0,
});

describe("couleurs des cultures", () => {
  it("suit la culture, pas son rang", () => {
    expect(knownCropColor("Riz")).toBe(knownCropColor("Riz paddy"));
    expect(knownCropColor("Tomate")).not.toBe(knownCropColor("Riz"));
    expect(knownCropColor("Sésame")).toBeUndefined();
  });
});

describe("cropSlices", () => {
  it("garde les cinq premières cultures et regroupe le reste", () => {
    const slices = cropSlices([
      crop("Riz", 255),
      crop("Oignon", 74),
      crop("Tomate", 45),
      crop("Maïs", 25),
      crop("Piment", 13),
      crop("Gombo", 4),
      crop("Arachide", 2),
      crop("Vide", 0),
    ]);
    expect(slices.map((s) => s.label)).toEqual([
      "Riz",
      "Oignon",
      "Tomate",
      "Maïs",
      "Piment",
      "Autres",
    ]);
    expect(slices.at(-1)).toMatchObject({ value: 6, color: OTHER_COLOR });
    // Même couleur que le riz quel que soit le tri.
    expect(cropSlices([crop("Oignon", 9), crop("Riz", 1)])[1]?.color).toBe(
      knownCropColor("Riz"),
    );
  });
});

describe("productionBars", () => {
  it("passe en tonnes et trie par production attendue", () => {
    const bars = productionBars([
      crop("Oignon", 10, 1_110_000),
      crop("Riz", 200, 1_530_000),
      crop("Sans référence", 5, 0),
    ]);
    expect(bars.map((b) => b.label)).toEqual(["Riz", "Oignon"]);
    expect(bars[0]).toMatchObject({ expectedT: 1530, lowT: 1224, highT: 1836 });
  });
});

describe("placeRows", () => {
  it("calcule la part faite à temps et trie de la meilleure à la plus faible", () => {
    const rows = placeRows([
      { place: "Diama", total: 10, on_time: 4, late: 3, remaining: 3 },
      { place: "Ronkh", total: 20, on_time: 18, late: 1, remaining: 1 },
      { place: "Vide", total: 0, on_time: 0, late: 0, remaining: 0 },
    ]);
    expect(rows.map((r) => [r.place, r.onTimePct])).toEqual([
      ["Ronkh", 90],
      ["Diama", 40],
    ]);
  });
});

describe("weeklySeries", () => {
  it("donne une série visites et une série diagnostics", () => {
    const w = weeklySeries([
      { week_start: "2026-12-14", visits: 3, diagnostics: 1 },
      { week_start: "2026-12-21", visits: 5, diagnostics: 0 },
    ]);
    expect(w.labels).toEqual([
      weekLabel("2026-12-14"),
      weekLabel("2026-12-21"),
    ]);
    expect(w.series.map((s) => s.values)).toEqual([
      [3, 5],
      [1, 0],
    ]);
    expect(w.total).toBe(9);
    expect(weekLabel("2026-12-08")).toMatch(/^8 déc/);
  });
});

describe("niceMax", () => {
  it("arrondit l'axe à un pas lisible", () => {
    expect(niceMax(1530)).toEqual({ top: 2000, step: 500 });
    expect(niceMax(7)).toEqual({ top: 8, step: 2 });
    expect(niceMax(0)).toEqual({ top: 4, step: 1 });
    expect(niceMax(1, 4, true)).toEqual({ top: 1, step: 1 });
  });
});
