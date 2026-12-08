import { describe, expect, it } from "vitest";

import { span, thresholdErrors } from "./soil-thresholds";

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
