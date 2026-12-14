import { describe, expect, it } from "vitest";

import { type JourneyInput, campaignJourney, focusStep } from "./campaign-journey";

const base: JourneyInput = {
  contract: { active: true, agents: 2 },
  campaign: {
    id: "c1",
    status: "active",
    start_date: "2026-11-01",
    end_date: "2027-03-31",
    speculations: [
      { name: "Oignon", hasItinerary: true },
      { name: "Tomate", hasItinerary: true },
    ],
  },
  producers: 13,
  parcels: 13,
  cycles: [
    { status: "in_progress", harvested: false },
    { status: "in_progress", harvested: false },
  ],
  late: 2,
  helpOpen: 6,
};
const states = (input: JourneyInput) => campaignJourney(input, new Date("2026-12-14")).map((s) => s.state);

describe("parcours d'une campagne en 7 étapes", () => {
  it("montre une campagne en cours de suivi avec des retards", () => {
    const steps = campaignJourney(base, new Date("2026-12-14"));
    expect(steps.map((s) => s.label)).toEqual([
      "Ouverture",
      "Préparation",
      "Enrôlement",
      "Mise en place",
      "Suivi",
      "Récolte",
      "Bilan",
    ]);
    expect(steps.map((s) => s.state)).toEqual(["done", "done", "done", "done", "blocked", "todo", "todo"]);
    expect(steps[4]?.detail).toBe("2 champs en retard, 6 demandes d'aide");
    expect(focusStep(steps)?.key).toBe("follow");
  });

  it("bloque la préparation sans itinéraire validé", () => {
    const input = {
      ...base,
      campaign: { ...base.campaign, status: "planned", speculations: [{ name: "Tomate", hasItinerary: false }] },
      cycles: [],
    };
    const steps = campaignJourney(input, new Date("2026-12-14"));
    expect(steps[1]).toMatchObject({ state: "blocked", detail: "Itinéraire manquant : Tomate" });
    expect(states(input).slice(3)).toEqual(["todo", "todo", "todo", "todo"]);
  });

  it("propose le bilan quand tout est récolté puis le marque fait à la clôture", () => {
    const harvested = { ...base, cycles: [{ status: "harvested", harvested: true }], late: 0, helpOpen: 0 };
    expect(states(harvested).slice(4)).toEqual(["done", "done", "current"]);
    expect(states({ ...harvested, campaign: { ...harvested.campaign, status: "closed" } }).at(-1)).toBe("done");
  });

  it("signale l'absence de contrat ou d'agent", () => {
    expect(campaignJourney({ ...base, contract: { active: true, agents: 0 } })[0]?.state).toBe("blocked");
    expect(campaignJourney({ ...base, contract: null })[0]?.state).toBe("done");
  });
});
