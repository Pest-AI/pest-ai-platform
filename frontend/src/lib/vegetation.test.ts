import { describe, expect, it } from "vitest";

import { formatIndex, ndviClass, vegetationByParcel } from "./vegetation";

describe("végétation (lot 44B)", () => {
  it("classe le NDVI sans valeur inventée", () => {
    expect(ndviClass(null)).toBe("none");
    expect(ndviClass(0.1)).toBe("v1");
    expect(ndviClass(0.35)).toBe("v3");
    expect(ndviClass(0.8)).toBe("v5");
    expect(formatIndex(0.4213)).toBe("0,42");
    expect(formatIndex(null)).toBe("—");
  });

  it("une parcelle sans image fiable n'a pas de vigueur", () => {
    const map = vegetationByParcel([
      {
        id: "a",
        state: "drop",
        observed_on: "2026-12-18",
        ndvi_mean: 0.42,
        change_pct: -31,
        valid_pixel_pct: 96,
      },
      {
        id: "b",
        state: "no_image",
        observed_on: "2026-11-20",
        ndvi_mean: 0.6,
        change_pct: 2,
        valid_pixel_pct: 80,
      },
    ]);
    expect(map.a).toMatchObject({ vclass: "v3", ndvi: 0.42, changePct: -31 });
    expect(map.b).toMatchObject({
      vclass: "none",
      ndvi: null,
      changePct: null,
    });
  });
});
