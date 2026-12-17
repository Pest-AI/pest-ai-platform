import type { Pack } from "../itinerary";
import { dayIso, formatKg, quantityLabel, stepOf, toKg } from "../producer-harvest";
import { stepDeclared } from "../producer-fields";

describe("récolte", () => {
  it("compte en sacs et enregistre les kilos", () => {
    expect(toKg(12, "bag50")).toBe(600);
    expect(toKg(7, "bag25")).toBe(175);
    expect(toKg(85, "kg")).toBe(85);
    expect(toKg(-3, "bag50")).toBe(0);
    expect(stepOf("kg")).toBe(10);
    expect(stepOf("bag50")).toBe(1);
  });

  it("choisit la date et l'écrit simplement", () => {
    expect(dayIso("2026-12-01", 0)).toBe("2026-12-01");
    expect(dayIso("2026-12-01", 1)).toBe("2026-11-30");
    expect(dayIso("2026-03-01", 2)).toBe("2026-02-27");
    expect(formatKg(600)).toBe("600 kg");
    expect(formatKg(12500)).toBe("12,5 t");
    expect(quantityLabel({ quantity_kg: "600", original_quantity: "12", original_unit: "sac de 50 kg" })).toBe("12 sacs de 50 kg");
    expect(quantityLabel({ quantity_kg: "50", original_quantity: "1", original_unit: "sac de 50 kg" })).toBe("1 sac de 50 kg");
    expect(quantityLabel({ quantity_kg: "85", original_quantity: "85", original_unit: "kg" })).toBe("85 kg");
  });
});

describe("travaux déclarés sur un champ de coopérative", () => {
  const pack = {
    cycles: [
      {
        id: "c1",
        steps: [
          { step: "s1", declared: "pending" },
          { step: "s2", declared: "rejected", declared_note: "Pas encore vu au champ" },
          { step: "s3" },
        ],
      },
    ],
  } as unknown as Pack;

  it("montre ce que l'agent doit encore confirmer, ou pourquoi il a refusé", () => {
    expect(stepDeclared(pack, "c1", "s1", new Set())).toEqual({ state: "pending", note: "" });
    expect(stepDeclared(pack, "c1", "s2", new Set())).toEqual({ state: "rejected", note: "Pas encore vu au champ" });
    expect(stepDeclared(pack, "c1", "s3", new Set())).toEqual({ state: "", note: "" });
    // Envoyée sans réseau : déjà « à confirmer » sur le téléphone.
    expect(stepDeclared(pack, "c1", "s3", new Set(["c1:s3"]))).toEqual({ state: "pending", note: "" });
  });
});
