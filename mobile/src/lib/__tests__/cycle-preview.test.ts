import { UNKNOWN_VARIETY, cyclePayload, formatHa } from "../cycle-preview";

const base = {
  parcel: "p1",
  crop: "rice",
  variety: "",
  hasVarieties: true,
  unit: "",
  campaign: "",
  sown: "yes" as const,
  date: "2026-12-01",
  area: "5 000",
  seed: "",
  planting: "",
  previous: "",
  intercropped: false,
};

describe("nouveau cycle", () => {
  it("envoie la variété choisie", () => {
    const p = cyclePayload({ ...base, variety: "v1" });
    expect(p.variety).toBe("v1");
    expect(p.variety_unknown).toBe(false);
    expect(p.declared_area_m2).toBe("5000.00");
    expect(p.sowing_date).toBe("2026-12-01");
    expect(p.status).toBe("in_progress");
  });

  it("dit « inconnue » si choisi, ou si la culture n'a pas de variété", () => {
    expect(cyclePayload({ ...base, variety: UNKNOWN_VARIETY })).toMatchObject({ variety: null, variety_unknown: true });
    expect(cyclePayload({ ...base, hasVarieties: false })).toMatchObject({ variety: null, variety_unknown: true });
    expect(cyclePayload(base).variety_unknown).toBe(false); // pas encore choisie : le serveur la demandera
  });

  it("transmet la culture associée et la surface vide", () => {
    const p = cyclePayload({ ...base, area: "", intercropped: true, sown: "no" });
    expect(p.declared_area_m2).toBeNull();
    expect(p.intercropped).toBe(true);
    expect(p.planned_sowing_date).toBe("2026-12-01");
  });

  it("affiche les hectares", () => {
    expect(formatHa(3500)).toBe("0,35 ha");
    expect(formatHa("10000.19")).toBe("1 ha");
  });
});
