import { intentsBody, togglePlan, updatePlan, whenLabel } from "../crop-intents";

describe("cultures prévues (lot 16)", () => {
  it("choix multiple : ajouter, retirer, compléter", () => {
    let plans = togglePlan([], "rice");
    plans = togglePlan(plans, "onion");
    expect(plans.map((p) => p.crop)).toEqual(["rice", "onion"]);
    plans = updatePlan(plans, "onion", { season: "cold_dry", sowing: "2027-01-10" });
    plans = togglePlan(plans, "rice");
    expect(intentsBody(plans)).toEqual([{ crop: "onion", season_type: "cold_dry", planned_sowing_date: "2027-01-10" }]);
  });

  it("date incomplète : pas envoyée", () => {
    expect(intentsBody([{ crop: "rice", season: "", sowing: "2027-0" }])[0]?.planned_sowing_date).toBeNull();
  });

  it("moment de chaque étape de préparation", () => {
    expect(whenLabel(30)).toBe("30 jours avant le semis");
    expect(whenLabel(0)).toBe("Au semis");
    expect(whenLabel(null)).toBe("Après chaque correction");
    expect(whenLabel(21, "2027-01-10")).toMatch(/^21 jours avant le semis \(10 janv/);
  });
});
