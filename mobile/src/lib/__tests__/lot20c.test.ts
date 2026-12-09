import type { Eligibility } from "../eligibility";
import type { Pack } from "../itinerary";
import { diagnosticTrack, doseForField, maladieParcels } from "../producer-diag";

describe("dose pour tout le champ", () => {
  it("multiplie la dose par hectare de l'agronome par la surface", () => {
    expect(doseForField("0,8 L/ha", 0.74)).toBe("0,6 litre");
    expect(doseForField("2 L / ha", 0.74)).toBe("1,5 litres");
    expect(doseForField("2,5 kg/ha", 4)).toBe("10 kilos");
    expect(doseForField("1 L/ha", 0.05)).toBe("50 millilitres");
    expect(doseForField("200 g/ha", 0.5)).toBe("100 grammes");
  });

  it("ne calcule rien sur une dose d'une autre forme", () => {
    expect(doseForField("20 ml pour 15 litres d'eau", 0.74)).toBeNull();
    expect(doseForField("1 L/ha", null)).toBeNull();
    expect(doseForField("1 L/ha", 0)).toBeNull();
  });
});

describe("demande de diagnostic", () => {
  it("suit la demande de la photo à la réponse", () => {
    expect(diagnosticTrack("analysing").map((t) => t.state)).toEqual(["done", "now", "next", "next"]);
    expect(diagnosticTrack("to_review").map((t) => t.state)).toEqual(["done", "done", "now", "next"]);
    expect(diagnosticTrack("validated").map((t) => t.state)).toEqual(["done", "done", "done", "done"]);
  });

  it("propose ses champs avec culture, ceux ouverts d'abord", () => {
    const elig = {
      limit: 3,
      parcels: [
        { parcel: { id: "a", agroid: "PAI-A", local_name: "Nord" }, allowed: false, reason: "limit", message: "Limite", remaining: 0, crop: "Riz" },
        { parcel: { id: "b", agroid: "PAI-B", local_name: "Sud" }, allowed: true, reason: "", message: "", remaining: 2, crop: "Oignon" },
        { parcel: { id: "c", agroid: "PAI-C", local_name: "" }, allowed: false, reason: "no_cycle", message: "", remaining: 0, crop: "" },
      ],
    } as Eligibility;
    const fields = {
      cycles: [
        { id: "c-b", parcel: { id: "b", agroid: "PAI-B", local_name: "Sud" }, unit: "Casier 31", crop: "Oignon", crop_code: "onion", status: "in_progress", editable: false },
      ],
    } as unknown as Pack;
    const out = maladieParcels(elig, fields);
    expect(out.map((p) => p.id)).toEqual(["b", "a"]);
    expect(out[0]).toMatchObject({ name: "Casier 31", cropCode: "onion", cycle: null, allowed: true });
    expect(out[1]).toMatchObject({ name: "Nord", crop: "Riz", allowed: false, message: "Limite" });
  });
});
