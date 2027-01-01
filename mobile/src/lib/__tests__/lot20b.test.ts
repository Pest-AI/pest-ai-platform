import type { Pack } from "../itinerary";
import { alertRows, orderAdvice } from "../producer-home";
import { cycleLength, cycleTab, ringProgress, shortDay, shortStage, stageTrack, weekTasks, whenLabel } from "../producer-fields";

const stages = [
  { name: "Semis", start_day: 0, end_day: 10 },
  { name: "Reprise", start_day: 11, end_day: 30 },
  { name: "Feuilles", start_day: 31, end_day: 70 },
  { name: "Bulbe", start_day: 71, end_day: 110 },
];

describe("mes champs", () => {
  it("place le jour du cycle sur l'anneau et les stades", () => {
    const c = { day: 80, sowing: "2026-09-20", harvest_to: "2027-01-28", stages, status: "in_progress" };
    expect(cycleLength(c)).toBe(130);
    expect(ringProgress(c)).toBeCloseTo(80 / 130);
    expect(stageTrack(c).map((s) => s.state)).toEqual(["done", "done", "done", "now", "next"]);
    expect(stageTrack(c).at(-1)?.name).toBe("Récolte");
    expect(stageTrack({ day: -5, stages, status: "planned" }).every((s) => s.state === "next")).toBe(true);
    expect(ringProgress({ day: null, sowing: null, harvest_to: null, stages: [] })).toBe(0);
  });

  it("nomme l'onglet et les dates simplement", () => {
    expect(cycleTab({ unit: "Casier 12", parcel: { id: "p", agroid: "A", local_name: "Champ" }, crop: "Oignon" })).toBe("Casier 12");
    expect(cycleTab({ unit: "", parcel: { id: "p", agroid: "A", local_name: "" }, crop: "Oignon" })).toBe("Oignon");
    expect(shortDay("2027-02-25")).toMatch(/25 févr/);
    expect(shortStage("Croissance des feuilles")).toBe("Croissance");
    expect(whenLabel("2026-12-09", "2026-12-09")).toBe("Aujourd'hui");
    expect(whenLabel("2026-12-10", "2026-12-09")).toBe("Demain");
    expect(whenLabel("2026-12-11", "2026-12-09")).toBe("Vendredi");
    expect(whenLabel("2026-12-06", "2026-12-09", "late")).toBe("En retard de 3 j");
  });
});

const step = (id: string, kind: string) => ({ id, position: 1, title: id, instructions: "", kind, kind_label: kind, inputs: "", is_key: false, window_days: 1 });
const pack = {
  generated_at: "2026-12-09T08:00:00Z",
  today: "2026-12-09",
  itineraries: [{ id: "it", name: "Oignon", version: 1, validated: true, steps: [step("engrais", "fertilization"), step("arroser", "irrigation"), step("traiter", "phytosanitary"), step("recolte", "harvest")] }],
  cycles: [
    {
      id: "c1",
      parcel: { id: "p1", agroid: "PAI-SN-1", local_name: "Champ" },
      unit: "",
      operator: "",
      crop: "Oignon",
      status: "in_progress",
      campaign: "",
      itinerary: "it",
      steps: [
        { step: "engrais", due: "2026-12-09", estimated: false, status: "", done_on: null, from_cycle: false, note: "", condition: "", signs: [] },
        { step: "arroser", due: "2026-12-05", estimated: false, status: "done", done_on: "2026-12-06", from_cycle: false, note: "", condition: "", signs: [] },
        { step: "traiter", due: "2026-12-15", estimated: false, status: "", done_on: null, from_cycle: false, note: "", condition: "", signs: [] },
        { step: "recolte", due: "2027-03-01", estimated: false, status: "", done_on: null, from_cycle: false, note: "", condition: "", signs: [] },
      ],
      commune: "",
      stage: "",
      delays: [],
      harvest: { state_label: "", low_kg: null, high_kg: null, expected_kg: null, harvested_kg: 0 },
      crop_code: "onion",
      season: "cold_dry",
      sowing: null,
      sowing_estimated: false,
      day: null,
      harvest_from: null,
      harvest_to: null,
      stages: [],
      editable: true,
    },
  ],
} as Pack;

describe("mes travaux", () => {
  it("lot 20I : seulement l'étape en cours de chaque champ, et celles faites cette semaine", () => {
    const r = weekTasks(pack, [], "2026-12-09");
    expect(r.week.map((t) => t.step.id)).toEqual(["engrais", "arroser"]);
    expect(r.week.map((t) => t.when)).toEqual(["Aujourd'hui", "Fait le 6 déc."]);
    expect([r.done, r.total]).toEqual([1, 2]);
    expect(r.later).toEqual([]);
    // Coché sur le téléphone, pas encore envoyé : déjà compté.
    const local = [{ cycle: "c1", step: "engrais", status: "done" as const, done_on: "2026-12-09", at: "2026-12-09T09:00:00Z" }];
    const after = weekTasks(pack, local, "2026-12-09");
    expect(after.done).toBe(2);
    // L'engrais fait, l'étape suivante (traiter) devient l'étape en cours.
    expect(after.week.filter((t) => !t.done).map((t) => t.step.id)).toEqual(["traiter"]);
  });
});

describe("alertes et conseils", () => {
  it("classe les alertes du plus grave au moins grave", () => {
    const rows = alertRows(
      [{ kind: "alert_heat", urgent: false, title: "Forte chaleur", text: "Jeudi 41°. Arrosez tôt." }],
      [
        { id: "c1:delay:x", kind: "delay", urgent: true, title: "Semis en retard", text: "Le semis a 12 jours de retard." },
        { id: "c1:stage", kind: "stage", urgent: false, title: "Stade", text: "…" },
      ],
    );
    expect(rows.map((r) => r.title)).toEqual(["Semis en retard", "Forte chaleur"]);
    expect(rows[0]?.adviceId).toBe("c1:delay:x");
    expect(rows[1]).toMatchObject({ icon: "heat", level: 2, sub: "Jeudi 41°." });
  });

  it("met les conseils pas encore notés en premier", () => {
    const items = [
      { id: "a", urgent: false },
      { id: "b", urgent: true },
      { id: "c", urgent: false },
    ];
    expect(orderAdvice(items, ["b"]).map((i) => i.id)).toEqual(["a", "c", "b"]);
    expect(orderAdvice(items, []).map((i) => i.id)).toEqual(["b", "a", "c"]);
  });
});
