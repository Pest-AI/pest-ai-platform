import { describe, expect, it } from "vitest";

import { formatTonnes, gapLabel, rangeLabel, yieldErrors } from "./yields";

const ok = {
  crop: "rice",
  low_t_ha: 4,
  typical_t_ha: 6,
  high_t_ha: 8,
  late_sowing_loss_pct: 20,
  severe_problem_loss_pct: null,
  source: "SAED",
};

describe("rendements", () => {
  it("formate les quantités", () => {
    expect(formatTonnes(2400)).toBe("2,4 t");
    expect(formatTonnes(850.4)).toBe("850 kg");
    expect(formatTonnes(null)).toBe("—");
    expect(rangeLabel(2000, 4000)).toBe("2 à 4 t");
    expect(rangeLabel(600, 1200)).toBe("600 kg à 1,2 t");
    expect(rangeLabel(1000, 1000)).toBe("1 t");
    expect(gapLabel(-58)).toBe("−58 % par rapport à l'estimation");
    expect(gapLabel(12)).toBe("+12 % par rapport à l'estimation");
  });

  it("contrôle la saisie", () => {
    expect(yieldErrors(ok)).toEqual([]);
    expect(yieldErrors({ ...ok, low_t_ha: 7 })).toEqual([
      "Il faut bas ≤ habituel ≤ haut.",
    ]);
    expect(yieldErrors({ ...ok, source: " " })).toHaveLength(1);
    expect(yieldErrors({ ...ok, late_sowing_loss_pct: 95 })).toHaveLength(1);
    expect(yieldErrors({ ...ok, high_t_ha: Number.NaN })).toHaveLength(1);
  });
});
