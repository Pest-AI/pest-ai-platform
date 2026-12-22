import { campaignToEnrol, filterRows, queuedDecisions, withQueued, type Roster } from "../reenrolment";

const row = (id: string, previous: boolean, status: "enrolled" | "left" | "pending", first = "Awa") => ({
  producer: { id, first_name: first, last_name: "Diop", producer_code: null, locality: "Guédé", section: "" },
  previous,
  parcels: 1,
  status,
  decided_on: null,
});

const roster: Roster = {
  previous_campaign: { id: "c0", name: "Contre-saison 2025" },
  counts: { previous: 2, returning: 0, new: 0, left: 0, pending: 3 },
  producers: [row("p1", true, "pending"), row("p2", true, "pending", "Moussa"), row("p3", false, "pending", "Fatou")],
};

describe("ré-enrôlement (lot 24J)", () => {
  it("choisit la campagne en cours, sinon la prochaine prévue", () => {
    const c = (id: string, status: string, start: string) => ({ id, name: id, status, start_date: start });
    expect(campaignToEnrol([c("a", "closed", "2026-01-01"), c("b", "planned", "2027-01-01"), c("c", "active", "2026-06-01")])?.id).toBe("c");
    expect(campaignToEnrol([c("b", "planned", "2027-01-01"), c("d", "planned", "2026-11-01")])?.id).toBe("b");
    expect(campaignToEnrol([c("a", "closed", "2026-01-01")])).toBeNull();
  });

  it("applique les gestes en attente et recompte", () => {
    const ops = [
      { entity_type: "campaign_enrolment", params: { campaign: "c1" }, payload: { producer: "p1", status: "enrolled" }, status: "pending" },
      { entity_type: "campaign_enrolment", params: { campaign: "c1" }, payload: { producer: "p2", status: "left" }, status: "pending" },
      { entity_type: "campaign_enrolment", params: { campaign: "c1" }, payload: { producer: "p3", status: "enrolled" }, status: "pending" },
      { entity_type: "campaign_enrolment", params: { campaign: "autre" }, payload: { producer: "p3", status: "left" }, status: "pending" },
      { entity_type: "campaign_enrolment", params: { campaign: "c1" }, payload: { producer: "p3", status: "left" }, status: "applied" },
    ];
    const queued = queuedDecisions(ops, "c1");
    expect([...queued.entries()]).toEqual([
      ["p1", "enrolled"],
      ["p2", "left"],
      ["p3", "enrolled"],
    ]);
    const view = withQueued(roster, queued);
    expect(view.counts).toEqual({ previous: 2, returning: 1, new: 1, left: 1, pending: 0 });
  });

  it("filtre à confirmer et recherche", () => {
    const view = withQueued(roster, new Map([["p1", "enrolled"]]));
    expect(filterRows(view.producers, "pending").map((r) => r.producer.id)).toEqual(["p2", "p3"]);
    expect(filterRows(view.producers, "all", "fatou").map((r) => r.producer.id)).toEqual(["p3"]);
  });
});
