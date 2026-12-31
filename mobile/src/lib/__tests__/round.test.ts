import type { OutboxOp } from "../outbox";
import { type Priority, buildRound, defaultPicked, targetPath, tourKey, visitsToday } from "../round";

const prio = (id: string, level: string, parcel: string | null, centroid: [number, number] | null = [-16, 16]): Priority => ({
  id,
  kind: "parcel",
  level,
  level_label: level,
  reason: "Manque d'eau",
  since: null,
  producer_name: `Producteur ${id}`,
  producer_phone: "",
  producer_id: null,
  parcel: parcel ? { id: parcel, agroid: null, local_name: parcel, centroid } : null,
  target: { screen: "parcel", id: parcel ?? id },
  planned: false,
});

const visit = (parcel: string, day: string, status: OutboxOp["status"] = "pending", workspace = "org:1"): OutboxOp => ({
  id: `op-${parcel}-${day}`,
  owner: "u",
  workspace,
  entity_type: "visit",
  operation: "create",
  params: {},
  payload: { parcel },
  client_created_at: `${day}T09:00:00.000Z`,
  client_sequence: 1,
  label: "Visite",
  status,
});

describe("Ma tournée", () => {
  it("partage la clé de tournée de l'écran Priorités", () => {
    expect(tourKey("org:1", "2027-01-05")).toBe("pestai:tour:org:1:2027-01-05");
  });

  it("prend par défaut les priorités critiques et élevées localisées", () => {
    const rows = [prio("a", "critical", "p1"), prio("b", "medium", "p2"), prio("c", "high", "p3", null), prio("d", "high", "p4")];
    expect(defaultPicked(rows)).toEqual(["a", "d"]);
  });

  it("compte les visites du jour de cet espace, sans les refusées", () => {
    const ops = [visit("p1", "2027-01-05"), visit("p2", "2027-01-05", "applied"), visit("p3", "2027-01-04"), visit("p4", "2027-01-05", "rejected"), visit("p5", "2027-01-05", "pending", "org:2")];
    const v = visitsToday(ops, "org:1", "2027-01-05");
    expect(v.count).toBe(2);
    expect([...v.parcels].sort()).toEqual(["p1", "p2"]);
  });

  it("retire les parcelles déjà visitées et calcule l'avancement", () => {
    const rows = [prio("a", "critical", "p1"), prio("b", "high", "p2"), prio("c", "high", "p3")];
    const r = buildRound(rows, null, { count: 3, parcels: new Set(["p1"]) }, null);
    expect(r.todo.map((x) => x.id)).toEqual(expect.arrayContaining(["b", "c"]));
    expect(r.todo).toHaveLength(2);
    expect(r.done).toBe(3);
    expect(r.total).toBe(5);
    expect(r.percent).toBe(60);
  });

  it("suit la tournée choisie par l'agent", () => {
    const rows = [prio("a", "critical", "p1"), prio("b", "medium", "p2")];
    const r = buildRound(rows, ["b"], { count: 0, parcels: new Set() }, null);
    expect(r.todo.map((x) => x.id)).toEqual(["b"]);
    expect(r.percent).toBe(0);
  });

  it("ouvre le bon écran pour chaque priorité", () => {
    expect(targetPath({ ...prio("a", "high", "p1"), target: { screen: "diagnostic", id: "d1" } })).toBe("/diagnostic/d1");
    expect(targetPath(prio("a", "high", "p1"))).toBe("/parcelles/p1");
  });
});
