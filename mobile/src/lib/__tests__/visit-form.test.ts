import { NONE, addAdvice, emptyDraft, fromLegacy, missing, observationsOf, toggleProblem } from "../visit-form";

describe("Fiche de visite en 3 étapes", () => {
  it("« Aucun » exclut les autres problèmes, et inversement", () => {
    expect(toggleProblem(["weeds"], NONE)).toEqual([NONE]);
    expect(toggleProblem([NONE], "weeds")).toEqual(["weeds"]);
    expect(toggleProblem(["weeds", "insects_seen"], "weeds")).toEqual(["insects_seen"]);
    expect(toggleProblem([NONE], NONE)).toEqual([]);
  });

  it("ajoute un conseil sans le doubler", () => {
    expect(addAdvice("", "Irriguer")).toBe("Irriguer");
    expect(addAdvice("Voir le canal.", "Irriguer")).toBe("Voir le canal. Irriguer");
    expect(addAdvice("Irriguer demain", "irriguer")).toBe("Irriguer demain");
  });

  it("bloque l'étape tant que l'essentiel manque", () => {
    const d = emptyDraft("o1");
    expect(missing(d, 0)).toMatch(/état/);
    expect(missing({ ...d, condition: "good" }, 0)).toBeNull();
    expect(missing(d, 1)).toMatch(/Aucun/);
    expect(missing({ ...d, problems: [NONE] }, 1)).toBeNull();
  });

  it("une seule observation : santé des plantes si ravageur ou maladie", () => {
    const d = { ...emptyDraft("o1"), stage: "tillering", severity: "high", affected_share: "10_25", problems: ["drought_stress", "insects_seen"] };
    expect(observationsOf(d)).toEqual([
      { id: "o1", observation_type: "plant_health", observed_stage: "tillering", severity: "high", symptoms: ["drought_stress", "insects_seen"], affected_share: "10_25", description: "" },
    ]);
    expect(observationsOf({ ...d, problems: ["weeds"] })[0]?.observation_type).toBe("crop_status");
    expect(observationsOf({ ...d, problems: [NONE] })).toEqual([]);
  });

  it("reprend un brouillon de l'ancienne fiche", () => {
    const old = {
      step: 3,
      cycle: "c1",
      unit: "",
      stage: "tillering",
      condition: "average",
      notes: "Pompe en panne",
      photos: [],
      observations: [
        { id: "x1", symptoms: ["weeds"], severity: "low", affected_share: "", description: "côté canal", photos: [{ key: "a", base64: "", contentType: "image/jpeg" as const }] },
        { id: "x2", symptoms: ["insects_seen", "weeds"], severity: "", affected_share: "", description: "", photos: [] },
      ],
    };
    const d = fromLegacy(old, "new");
    expect(d.step).toBe(0);
    expect(d.obsId).toBe("x1");
    expect(d.problems).toEqual(["weeds", "insects_seen"]);
    expect(d.problemPhotos).toHaveLength(1);
    expect(d.advice).toBe("Pompe en panne. côté canal");
    expect(fromLegacy({ ...emptyDraft("z"), step: 5, problems: [NONE] }, "n").step).toBe(2);
  });
});
