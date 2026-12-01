import { describe, expect, it } from "vitest";

import {
  bucketLabel,
  isFiltered,
  overviewFilters,
  responseTime,
  share,
} from "./overview";

describe("vue d'ensemble", () => {
  it("lit les filtres de l'URL et ignore les valeurs invalides", () => {
    const f = overviewFilters({
      type: "ngo",
      org: "pas-un-uuid",
      zone: "vfs",
      culture: "Tomate;",
      periode: "12",
    });
    expect(f).toEqual({
      organization_type: "ngo",
      organization: undefined,
      zone: "vfs",
      crop: undefined,
      days: 30,
    });
    expect(isFiltered(overviewFilters({ periode: "90" }))).toBe(false);
    expect(overviewFilters({ periode: "365" }).days).toBe(365);
  });

  it("formate délais, parts et périodes", () => {
    expect(responseTime(0.4)).toBe("24 min");
    expect(responseTime(6.2)).toBe("6 h");
    expect(responseTime(60)).toBe("2,5 j");
    expect(responseTime(null)).toBe("—");
    expect(share(1, 4)).toBe("25 %");
    expect(share(1, 0)).toBe("—");
    expect(bucketLabel("2026-11-23", "week")).toBe("23 nov.");
  });
});
