import { anyAllowed, remainingLabel, ruleFor } from "../eligibility";

const row = (id: string, allowed: boolean, remaining = 0) => ({
  parcel: { id, agroid: id, local_name: "" },
  allowed,
  reason: allowed ? "" : "no_cycle",
  message: allowed
    ? ""
    : "Pas de culture en cours sur cette parcelle : demandez à votre agent.",
  remaining,
  crop: "Riz",
  opens_on: null,
  step: "",
});

describe("diagnostic du producteur", () => {
  const e = { limit: 3, parcels: [row("a", false), row("b", true, 2)] };
  it("trouve la règle d'une parcelle", () => {
    expect(ruleFor(e, "b")?.allowed).toBe(true);
    expect(ruleFor(e, "z")).toBeNull();
  });
  it("sait s'il reste une parcelle permise", () => {
    expect(anyAllowed(e)).toBe(true);
    expect(anyAllowed({ limit: 3, parcels: [row("a", false)] })).toBe(false);
    expect(anyAllowed(null)).toBe(false);
  });
  it("dit combien il en reste", () => {
    expect(remainingLabel(row("b", true, 1))).toBe(
      "Encore 1 diagnostic ce mois-ci",
    );
    expect(remainingLabel(row("b", true, 2))).toBe(
      "Encore 2 diagnostics ce mois-ci",
    );
  });
});
