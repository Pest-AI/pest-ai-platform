import { describe, expect, it } from "vitest";

import { cycleLabel, statusFilter } from "./varieties";

describe("variétés", () => {
  it("écrit le cycle selon ce que la source donne", () => {
    expect(cycleLabel(105, 120)).toBe("105 à 120 jours");
    expect(cycleLabel(115, 115)).toBe("115 jours");
    expect(cycleLabel(null, 90)).toBe("90 jours");
    expect(cycleLabel(null, null)).toBeNull();
  });

  it("montre d'abord les variétés à confirmer", () => {
    expect(statusFilter(undefined)).toBe("proposed");
    expect(statusFilter("validated")).toBe("validated");
    expect(statusFilter("n'importe quoi")).toBe("proposed");
  });
});
