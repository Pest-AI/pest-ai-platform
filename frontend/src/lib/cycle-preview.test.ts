import { describe, expect, it } from "vitest";

import { UNKNOWN_VARIETY, formatHa, formatKgFr, previewBody } from "./cycle-preview";

const base = {
  parcel: "11111111-1111-1111-1111-111111111111",
  crop: "rice",
  variety: "",
  hasVarieties: true,
  unit: "",
  campaign: "",
  started: true,
  sowing: "2026-12-01",
  planned: "",
  harvest: "",
  area: "5 000",
  intercropped: false,
};

describe("prévisions d'un nouveau cycle", () => {
  it("prépare le même corps que l'enregistrement", () => {
    const b = previewBody({ ...base, variety: "22222222-2222-2222-2222-222222222222" });
    expect(b.variety).toBe("22222222-2222-2222-2222-222222222222");
    expect(b.variety_unknown).toBe(false);
    expect(b.declared_area_m2).toBe("5000.00");
    expect(b.status).toBe("in_progress");
    expect(b.expected_harvest_date).toBeNull();
  });

  it("dit « inconnue » si choisi, ou sans variété dans le référentiel", () => {
    expect(previewBody({ ...base, variety: UNKNOWN_VARIETY })).toMatchObject({ variety: null, variety_unknown: true });
    expect(previewBody({ ...base, hasVarieties: false }).variety_unknown).toBe(true);
  });

  it("formate surfaces et quantités", () => {
    expect(formatHa(3500)).toBe("0,35 ha");
    expect(formatKgFr(3000)).toBe("3\u00a0000 kg");
    expect(formatKgFr(12500)).toBe("12,5 t");
    expect(formatKgFr(null)).toBe("—");
  });
});
