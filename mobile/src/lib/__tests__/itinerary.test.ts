import {
  closeProblem,
  currentStep,
  cycleView,
  schedule,
  undoable,
  cyclesOfAgroid,
  harvestLine,
  stateLabel,
  stepState,
  todo,
  type Pack,
} from "../itinerary";

const pack: Pack = {
  generated_at: "2026-12-01T10:00:00Z",
  today: "2026-12-01",
  itineraries: [
    {
      id: "it",
      name: "Riz irrigué",
      version: 1,
      validated: true,
      steps: [
        {
          id: "s1",
          position: 1,
          title: "Préparation",
          instructions: "",
          kind: "land_preparation",
          kind_label: "Préparation du sol",
          inputs: "",
          is_key: false,
          window_days: 5,
        },
        {
          id: "s2",
          position: 2,
          title: "Urée",
          instructions: "",
          kind: "fertilization",
          kind_label: "Fertilisation",
          inputs: "Urée 100 kg/ha",
          is_key: true,
          window_days: 3,
        },
        {
          id: "s3",
          position: 3,
          title: "Désherbage",
          instructions: "",
          kind: "weeding",
          kind_label: "Désherbage",
          inputs: "",
          is_key: false,
          window_days: 5,
        },
      ],
    },
  ],
  cycles: [
    {
      id: "c1",
      parcel: { id: "p1", agroid: "PAI-SN-AAAA1111", local_name: "Champ Nord" },
      unit: "",
      operator: "Awa Diallo",
      crop: "Riz",
      crop_code: "rice",
      season: "rainy",
      sowing: null,
      sowing_estimated: false,
      day: null,
      harvest_from: null,
      harvest_to: null,
      stages: [],
      editable: true,
      status: "in_progress",
      campaign: "Hivernage 2026",
      itinerary: "it",
      commune: "Podor",
      stage: "Tallage",
      delays: [],
      harvest: {
        state_label: "Estimé",
        low_kg: 2000,
        high_kg: 4000,
        expected_kg: 2400,
        harvested_kg: 0,
      },
      steps: [
        {
          step: "s1",
          due: "2026-10-22",
          estimated: false,
          status: "",
          done_on: null,
          from_cycle: false,
          note: "",
          condition: "",
          signs: [],
        },
        {
          step: "s2",
          due: "2026-11-22",
          estimated: false,
          status: "",
          done_on: null,
          from_cycle: false,
          note: "",
          condition: "",
          signs: [],
        },
        {
          step: "s3",
          due: "2026-12-16",
          estimated: false,
          status: "",
          done_on: null,
          from_cycle: false,
          note: "",
          condition: "",
          signs: [],
        },
      ],
    },
  ],
};

describe("itinéraire sur le téléphone", () => {
  it("calcule l'état comme le serveur", () => {
    expect(stepState("2026-11-22", 3, "", null, "2026-12-01")).toEqual({
      state: "late",
      gap: 9,
    });
    expect(stepState("2026-12-02", 3, "", null, "2026-12-01").state).toBe(
      "now",
    );
    expect(stepState("2026-12-16", 3, "", null, "2026-12-01").state).toBe(
      "upcoming",
    );
    expect(
      stepState("2026-11-22", 3, "done", "2026-11-24", "2026-12-01"),
    ).toEqual({ state: "done", gap: 0 });
    expect(
      stepState("2026-11-22", 3, "done", "2026-12-01", "2026-12-01"),
    ).toEqual({ state: "done", gap: 9 });
    expect(stepState(null, 3, "", null, "2026-12-01").state).toBe("undated");
  });

  it("ajoute les saisies pas encore envoyées", () => {
    const before = cycleView(pack, "c1", [], "2026-12-01");
    expect(before?.counts).toMatchObject({ late: 2, keyLate: 1, total: 3 });
    const local = [
      {
        cycle: "c1",
        step: "s2",
        status: "done" as const,
        done_on: "2026-12-01",
        at: "1",
      },
    ];
    const after = cycleView(pack, "c1", local, "2026-12-01");
    const uree = after?.steps.find((s) => s.id === "s2");
    expect(uree).toMatchObject({ state: "done", gap: 9, local: true });
    expect(after?.counts.keyLate).toBe(0);
    const undone = cycleView(
      pack,
      "c1",
      [...local, { ...local[0]!, status: "undone", done_on: null, at: "2" }],
      "2026-12-01",
    );
    expect(undone?.steps.find((s) => s.id === "s2")?.state).toBe("late");
  });

  it("garde l'observation laissée à la validation (lot 19C)", () => {
    const local = [{ cycle: "c1", step: "s2", status: "done" as const, done_on: "2026-12-01", note: "Fait autrement : 2 sacs", at: "1" }];
    const v = cycleView(pack, "c1", local, "2026-12-01");
    expect(v?.steps.find((s) => s.id === "s2")?.note).toBe("Fait autrement : 2 sacs");
    const undone = cycleView(pack, "c1", [...local, { ...local[0]!, status: "undone" as const, done_on: null, at: "2" }], "2026-12-01");
    expect(undone?.steps.find((s) => s.id === "s2")?.note).toBe("");
  });

  it("met en avant les retards de semis ou de récolte", () => {
    const late = {
      ...pack,
      cycles: [
        {
          ...pack.cycles[0]!,
          delays: ["Récolte attendue depuis 20 jours"],
          steps: [],
        },
      ],
    };
    const items = todo(late, [], "2026-12-01");
    expect(items).toHaveLength(1);
    expect(items[0]?.delays).toEqual(["Récolte attendue depuis 20 jours"]);
    expect(cycleView(late, "c1", [], "2026-12-01")?.stage).toBe("Tallage");
  });

  it("liste ce qui est à faire et retrouve un AgroID", () => {
    const items = todo(pack, [], "2026-12-01");
    expect(items).toHaveLength(1);
    expect(items[0]?.next?.id).toBe("s1");
    expect(cyclesOfAgroid(pack, " pai-sn-aaaa1111 ")).toHaveLength(1);
    expect(stateLabel({ state: "late", gap: 1 })).toBe("En retard de 1 jour");
    expect(stateLabel({ state: "done", gap: -2 })).toBe(
      "Fait, 2 jours en avance",
    );
  });
});

describe("production attendue (lot 6)", () => {
  it("résume l'estimation, la récolte en cours et le réel", () => {
    const h = {
      state_label: "Estimé",
      low_kg: 2000,
      high_kg: 4000,
      expected_kg: 2400 as number | null,
      harvested_kg: 0,
    };
    expect(harvestLine(h)).toBe(
      "Production attendue : 2,4 t, entre 2 t et 4 t",
    );
    expect(
      harvestLine({
        ...h,
        state_label: "Récolte en cours",
        harvested_kg: 1000,
      }),
    ).toBe("Production attendue : 2,4 t, dont 1 t récoltés");
    expect(
      harvestLine({ ...h, state_label: "Récolté", expected_kg: 1000 }),
    ).toBe("Récolté : 1 t");
    expect(harvestLine({ ...h, expected_kg: null })).toBeNull();
    expect(harvestLine(undefined)).toBeNull();
  });
});

describe("étape par étape (2027)", () => {
  const at = "2026-12-01T11:00:00Z";
  it("met en avant la première étape non fermée et rouvre seulement la dernière", () => {
    const v = cycleView(pack, "c1", [], "2026-12-01");
    expect(v && currentStep(v)?.step.id).toBe("s1");
    expect(v && undoable(v)).toBeNull();
    const local = [
      { cycle: "c1", step: "s1", status: "done" as const, done_on: "2026-11-30", note: "", condition: "good", signs: ["weeds"], at },
      { cycle: "c1", step: "s2", status: "skipped" as const, done_on: null, note: "Pas d'urée", condition: "average", signs: [], at },
    ];
    const after = cycleView(pack, "c1", local, "2026-12-01");
    expect(after && currentStep(after)?.index).toBe(2);
    expect(after && undoable(after)?.id).toBe("s2");
    expect(after?.steps[0]?.signs).toEqual(["weeds"]);
  });

  it("range le programme par date", () => {
    const [first] = schedule(pack, [], "2026-12-01");
    expect(first?.step.id).toBe("s1");
    expect(first?.bucket).toBe("late");
    expect(first?.total).toBe(3);
  });

  it("exige l'état de la culture, et une note pour un écart ou un refus", () => {
    expect(closeProblem("done", "", "")).toContain("état");
    expect(closeProblem("done", "good", "")).toBeNull();
    expect(closeProblem("skipped", "good", "")).toContain("pourquoi");
    expect(closeProblem("different", "poor", "2 sacs")).toBeNull();
  });
});
