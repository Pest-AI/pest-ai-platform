import { UNKNOWN_VARIETY, areaBar, cyclePayload, formatHa, haToM2, m2ToHaInput } from "../cycle-preview";

const base = {
  parcel: "p1",
  crop: "rice",
  variety: "",
  hasVarieties: true,
  unit: "",
  campaign: "",
  sown: "yes" as const,
  date: "2026-12-01",
  area: "0,5",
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

  it("saisit la surface en hectares", () => {
    expect(haToM2("0,5")).toBe(5000);
    expect(haToM2("1.25")).toBe(12500);
    expect(haToM2(" 2 ")).toBe(20000);
    expect(haToM2("")).toBeNull();
    expect(haToM2("0")).toBeNull();
    expect(haToM2("abc")).toBeNull();
    expect(m2ToHaInput(8000)).toBe("0,8");
    expect(m2ToHaInput(14000)).toBe("1,4");
  });

  it("calcule la barre de surface disponible", () => {
    const area = { capacity_m2: 14000, used_m2: 6000, free_m2: 8000, cycle_m2: 5000, scope: "parcelle", exceeds: false };
    const bar = areaBar(area, 5000)!;
    expect(bar.freeM2).toBe(8000);
    expect(bar.leftM2).toBe(3000);
    expect(bar.used + bar.cycle + bar.free).toBeCloseTo(1);
    // Dépassement : la part du cycle s'arrête à la surface libre, le reste est négatif.
    const over = areaBar({ ...area, exceeds: true }, 10000)!;
    expect(over.leftM2).toBe(-2000);
    expect(over.free).toBe(0);
    expect(areaBar({ ...area, capacity_m2: null }, 5000)).toBeNull();
  });

  it("affiche les hectares", () => {
    expect(formatHa(3500)).toBe("0,35 ha");
    expect(formatHa("10000.19")).toBe("1 ha");
  });
});
