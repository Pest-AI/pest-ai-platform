import { describe, expect, it } from "vitest";

import { doseErrors, span, thresholdErrors } from "./soil-thresholds";

const ok = {
  alert_low: "5.5",
  ideal_min: "6",
  ideal_max: "7",
  alert_high: "7.5",
  source: "Guide",
};

describe("seuils de sol", () => {
  it("accepte des bornes ordonnées avec source", () => {
    expect(thresholdErrors(ok)).toEqual([]);
    expect(thresholdErrors({ ...ok, alert_low: "", ideal_min: "" })).toEqual(
      [],
    );
  });
  it("refuse le désordre, l'absence de source ou de borne", () => {
    expect(thresholdErrors({ ...ok, ideal_min: "8" })[0]).toMatch(
      /alerte basse ≤/,
    );
    expect(thresholdErrors({ ...ok, source: " " })).toContain(
      "La source est obligatoire.",
    );
    expect(
      thresholdErrors({
        alert_low: "",
        ideal_min: "",
        ideal_max: "",
        alert_high: "",
        source: "x",
      }),
    ).toContain("Indiquez au moins une borne.");
    expect(thresholdErrors({ ...ok, ideal_max: "abc" })).toContain(
      "Une borne n'est pas un nombre.",
    );
  });
  it("affiche une plage", () => {
    expect(span("6.00", "7.00")).toBe("6 – 7");
    expect(span(null, "1500.00")).toBe(`≤ 1${"\u202f"}500`);
    expect(span(null, null)).toBe("—");
  });
});

describe("doses", () => {
  const ok = {
    product: "Chaux",
    dose_min: "1",
    dose_max: "2",
    days_before_sowing: "",
    source: "SAED",
  };
  it("accepte une dose complète", () => expect(doseErrors(ok)).toEqual([]));
  it("refuse une dose incohérente", () => {
    expect(doseErrors({ ...ok, dose_min: "3" })).toContain(
      "Il faut 0 < dose min ≤ dose max.",
    );
    expect(doseErrors({ ...ok, product: " " })).toContain(
      "Indiquez le produit.",
    );
    expect(doseErrors({ ...ok, days_before_sowing: "200" })[0]).toMatch(
      /entre 0 et 120/,
    );
  });
});
