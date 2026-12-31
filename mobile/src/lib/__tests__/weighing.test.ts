import { canWeigh, frNumber, gapPct, gapVerdict, harvestPayload, parseKg, perBag } from "../weighing";

describe("pesée de récolte", () => {
  it("lit le poids tapé avec espaces et virgule", () => {
    expect(parseKg("1 240")).toBe(1240);
    expect(parseKg("1240,5")).toBe(1240.5);
    expect(parseKg("")).toBeNaN();
    expect(parseKg("12a")).toBeNaN();
  });

  it("calcule le poids moyen d'un sac", () => {
    expect(perBag(1240, 16)).toBe(77.5);
    expect(perBag(1240, 0)).toBeNull();
    expect(perBag(0, 4)).toBeNull();
  });

  it("compare à la récolte prévue", () => {
    expect(gapPct(1240, 1300)).toBe(-5);
    expect(gapVerdict(gapPct(1240, 1300))).toBe("normal");
    expect(gapVerdict(gapPct(600, 1300))).toBe("check");
    expect(gapPct(1240, null)).toBeNull();
    expect(gapVerdict(null)).toBeNull();
  });

  it("n'autorise que les cycles en cours ou récoltés", () => {
    expect(canWeigh("in_progress")).toBe(true);
    expect(canWeigh("harvested")).toBe(true);
    expect(canWeigh("planned")).toBe(false);
    expect(canWeigh("abandoned")).toBe(false);
  });

  it("prépare une récolte pesée", () => {
    expect(harvestPayload({ totalKg: 1240, bags: 16, date: "2026-12-31", ticket: true })).toEqual({
      harvest_date: "2026-12-31",
      quantity_kg: "1240.00",
      original_quantity: "16.000",
      original_unit: "sac",
      measurement_method: "weighed",
      notes: "Pesée sur balance, ticket photographié.",
    });
    expect(harvestPayload({ totalKg: 300, bags: 0, date: "2026-12-30", ticket: false }).original_quantity).toBeNull();
  });
});

describe("format des nombres", () => {
  it("sépare les milliers par une espace insécable classique", () => {
    expect(frNumber(1240)).toBe("1\u00a0240");
    expect(frNumber(77.5)).toBe("77,5");
  });
});
