import { describe, expect, it } from "vitest";

import { phaseOf, pickYear, yearOptions } from "./reference-campaigns";

const ref = {
  start_date: "2026-10-01",
  sowing_start: "2026-11-01",
  sowing_end: "2026-12-31",
  end_date: "2027-04-30",
};

describe("campagnes de référence", () => {
  it("présélectionne l'année en cours", () => {
    const today = new Date("2026-12-14T12:00:00Z");
    expect(yearOptions(today)).toEqual([2025, 2026, 2027, 2028]);
    expect(pickYear(undefined, today)).toBe(2026);
    expect(pickYear("2027", today)).toBe(2027);
    expect(pickYear("1999", today)).toBe(2026);
  });

  it("situe la campagne à la date du jour", () => {
    expect(phaseOf(ref, "2026-09-01").label).toBe("À venir");
    expect(phaseOf(ref, "2026-10-15").label).toBe("Préparation");
    expect(phaseOf(ref, "2026-12-14").label).toBe("Semis en cours");
    expect(phaseOf(ref, "2027-02-01").label).toBe("Saison en cours");
    expect(phaseOf(ref, "2027-05-01").label).toBe("Terminée");
  });
});
