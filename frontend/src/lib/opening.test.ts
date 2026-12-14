import { describe, expect, it } from "vitest";

import {
  type OpeningState,
  checklist,
  nextStep,
  previousStep,
  readyToOpen,
  stepDone,
  stepOf,
} from "./opening";

const complete: OpeningState = {
  organization: {
    name: "GIE de Mboro",
    agro_zone: "niayes",
    communes: ["mboro"],
    target_members: 150,
    target_hectares: "80.00",
    target_crops: ["onion"],
    managers: [{ status: "invited" }],
    lead: { id: "a1" },
  },
  contracts: [{ status: "upcoming" }],
  agents: [{ status: "invited" }],
};

describe("assistant « Ouvrir une organisation »", () => {
  it("navigue dans les 6 étapes", () => {
    expect(stepOf("equipe")).toBe("equipe");
    expect(stepOf("n'importe quoi")).toBe("identite");
    expect(nextStep("contrat")).toBe("equipe");
    expect(nextStep("recapitulatif")).toBe("recapitulatif");
    expect(previousStep("identite")).toBeNull();
  });

  it("ouvre seulement avec gérant, référent PEST AI, agent et contrat", () => {
    expect(readyToOpen(checklist(complete))).toBe(true);
    for (const missing of [
      { ...complete, agents: [{ status: "revoked" }] },
      { ...complete, organization: { ...complete.organization!, lead: null } },
      { ...complete, contracts: [{ status: "ended" }] },
      {
        ...complete,
        organization: { ...complete.organization!, managers: [] },
      },
    ]) {
      expect(readyToOpen(checklist(missing))).toBe(false);
    }
  });

  it("les communes sont facultatives, la zone est obligatoire", () => {
    const noCommunes = {
      ...complete,
      organization: { ...complete.organization!, communes: [] },
    };
    expect(readyToOpen(checklist(noCommunes))).toBe(true);
    const noZone = {
      ...complete,
      organization: { ...complete.organization!, agro_zone: null },
    };
    expect(stepDone(checklist(noZone), "identite")).toBe(false);
  });

  it("nouvelle organisation : rien n'est fait", () => {
    const empty = checklist({
      organization: null,
      contracts: [],
      agents: [],
    });
    expect(empty.filter((c) => c.done)).toEqual([]);
  });

  it("la première campagne est facultative (lot 24E)", () => {
    const checks = checklist({ ...complete, campaigns: [] });
    expect(checks.find((c) => c.key === "campaign")).toMatchObject({ done: false, required: false });
    expect(readyToOpen(checks)).toBe(true);
    expect(stepDone(checklist({ ...complete, campaigns: [{ id: "c1" }] }), "campagne")).toBe(false);
  });
});
