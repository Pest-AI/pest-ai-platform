import { compareTests, daysBetween, idealsOf, measuredAt, stepsBetween } from "../soil-evolution";

const test = (at: string, values: [string, string][]) =>
  ({
    id: at,
    method: "field_kit",
    device_model: "",
    measured_at: at,
    depth_cm: null,
    position: null,
    cultivation_unit: null,
    notes: "",
    created_at: at,
    values: values.map(([parameter, value]) => ({ parameter, label: parameter.toUpperCase(), value, unit: "", unusual: false })),
  }) as never;

describe("évolution du sol", () => {
  const before = test("2026-11-10T12:00:00Z", [["ph", "5.6"], ["nitrogen", "18"], ["ec", "900"], ["moisture", "24"]]);
  const after = test("2027-01-01T12:00:00Z", [["ph", "6.2"], ["nitrogen", "32"], ["ec", "1100"], ["moisture", "24.2"], ["potassium", "185"]]);

  it("dit si chaque valeur se rapproche de la plage idéale", () => {
    const ideals = idealsOf([
      { code: "ph", ideal_min: "6", ideal_max: "7", },
      { code: "nitrogen", ideal_min: "30", ideal_max: null },
      { code: "ec", ideal_min: null, ideal_max: "800" },
    ]);
    const rows = compareTests(after, before, ideals);
    const by = Object.fromEntries(rows.map((r) => [r.code, r]));
    expect(by.ph!.trend).toBe("better");
    expect(by.ph!.delta).toBeCloseTo(0.6);
    expect(by.nitrogen!.trend).toBe("better");
    expect(by.ec!.trend).toBe("worse"); // salinité qui monte au-delà du maximum
    expect(by.moisture!.trend).toBe("same"); // écart de moins de 2 %
    expect(by.potassium).toBeUndefined(); // pas mesuré au relevé précédent
  });

  it("sans plage idéale, dit seulement si la valeur monte ou descend", () => {
    const rows = compareTests(after, before);
    expect(rows.find((r) => r.code === "ph")!.trend).toBe("up");
  });

  it("liste les étapes de l'itinéraire faites entre les deux relevés", () => {
    const pack = {
      generated_at: "",
      today: "",
      itineraries: [{ id: "it", name: "", version: 1, validated: true, steps: [
        { id: "s1", position: 1, title: "Lessivage", instructions: "", kind: "", kind_label: "", inputs: "", is_key: false, window_days: 3 },
        { id: "s2", position: 2, title: "Fumure de fond", instructions: "", kind: "", kind_label: "", inputs: "", is_key: true, window_days: 3 },
        { id: "s3", position: 3, title: "Désherbage", instructions: "", kind: "", kind_label: "", inputs: "", is_key: false, window_days: 3 },
      ] }],
      cycles: [
        { id: "c1", parcel: { id: "P1" }, crop: "Tomate", itinerary: "it", steps: [
          { step: "s2", status: "done", done_on: "2026-12-12" },
          { step: "s1", status: "done", done_on: "2026-11-20" },
          { step: "s3", status: "", done_on: null },
        ] },
        { id: "c2", parcel: { id: "P2" }, crop: "Riz", itinerary: "it", steps: [{ step: "s1", status: "done", done_on: "2026-12-01" }] },
      ],
    } as never;
    const steps = stepsBetween(pack, "P1", "2026-11-10T12:00:00Z", "2027-01-01T12:00:00Z");
    expect(steps.map((s) => s.title)).toEqual(["Lessivage", "Fumure de fond"]);
    expect(steps[1]!.key).toBe(true);
    expect(stepsBetween(pack, "P1", "2026-12-15", "2027-01-01")).toEqual([]);
  });

  it("date du relevé : midi le jour choisi, maintenant pour aujourd'hui", () => {
    const now = new Date(2027, 0, 1, 9, 30);
    expect(measuredAt("", now)).toBe(now.toISOString());
    expect(measuredAt("2027-01-01", now)).toBe(now.toISOString());
    expect(measuredAt("2026-12-28", now)).toBe(new Date(2026, 11, 28, 12).toISOString());
    expect(daysBetween("2026-11-10T12:00:00Z", "2027-01-01T12:00:00Z")).toBe(52);
  });
});
