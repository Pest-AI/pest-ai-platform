import { describe, expect, it } from "vitest";

import {
  gapLabel,
  lateLabel,
  offsetLabel,
  progress,
  sortSteps,
  stepErrors,
} from "./itineraries";

const step = (over = {}) => ({
  key: "a",
  title: "Semis",
  instructions: "",
  kind: "sowing",
  anchor: "sowing",
  day_offset: 0,
  window_days: 2,
  is_key: false,
  watch: false,
  inputs: "",
  ...over,
});

describe("itinéraires", () => {
  it("dit la date d'une étape en mots", () => {
    expect(offsetLabel(0, "sowing")).toBe("Jour du semis");
    expect(offsetLabel(-10, "sowing")).toBe("10 jours avant le semis");
    expect(offsetLabel(1, "transplanting")).toBe("1 jour après le repiquage");
  });

  it("dit l'écart d'une étape", () => {
    expect(gapLabel(0)).toBe("à temps");
    expect(gapLabel(9)).toBe("9 jours en retard");
    expect(gapLabel(-1)).toBe("1 jour en avance");
    expect(lateLabel(3)).toBe("3 jours de retard");
  });

  it("calcule l'avancement et range le calendrier", () => {
    expect(progress({ total: 4, done: 1, skipped: 1 })).toBe(50);
    expect(progress({ total: 0, done: 0, skipped: 0 })).toBe(0);
    const sorted = sortSteps([
      step({ day_offset: 5, anchor: "transplanting" }),
      step({ day_offset: 21 }),
      step({ day_offset: -10 }),
    ]);
    expect(sorted.map((s) => `${s.anchor}${s.day_offset}`)).toEqual([
      "sowing-10",
      "sowing21",
      "transplanting5",
    ]);
  });

  it("refuse un produit phytosanitaire et les valeurs hors bornes", () => {
    expect(stepErrors([step()])).toEqual([]);
    const errors = stepErrors([
      step({ title: " " }),
      step({ kind: "phytosanitary", inputs: "Insecticide" }),
      step({ day_offset: 400, window_days: 90 }),
    ]);
    expect(errors).toHaveLength(4);
  });
});
