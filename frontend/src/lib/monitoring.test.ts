import { describe, expect, it } from "vitest";

import { itemKey, monitoringStatus, readItems, showValue } from "./monitoring";

describe("cadre de résultats", () => {
  it("lit les indicateurs choisis sans doublon ni valeur douteuse", () => {
    expect(
      readItems([
        "crop-yield:rice",
        "crop-yield:rice",
        "production",
        "<script>",
        "producers-supported:../x",
      ]),
    ).toEqual([
      { indicator: "crop-yield", crop: "rice" },
      { indicator: "production", crop: null },
    ]);
    expect(itemKey("crop-yield", "onion")).toBe("crop-yield:onion");
  });

  it("montre une valeur masquée, absente ou chiffrée", () => {
    expect(showValue({ value: null, masked: true }, "t")).toBe("Masqué");
    expect(showValue(null)).toBe("—");
    expect(showValue({ value: "6.00", masked: false }, "t/ha")).toBe("6 t/ha");
    expect(showValue({ value: "1064.50", masked: false })).toBe("1\u202f064,5");
  });

  it("donne l'état du programme", () => {
    expect(monitoringStatus({ status: "active" }).label).toBe("En préparation");
    expect(
      monitoringStatus({
        status: "active",
        monitoring_started_at: "2027-01-01",
      }).label,
    ).toBe("En suivi");
    expect(monitoringStatus({ status: "closed" }).label).toBe("Clôturé");
  });
});
