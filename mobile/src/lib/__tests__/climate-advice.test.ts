import { audienceBody, dayLabel, forecastTotals, sendProblem, smsHint, smsLength } from "../climate-advice";

const some = { everyone: false, crop: "", producers: ["p1"] };

describe("conseil météo (ADR-0014)", () => {
  it("compte les caractères comme un SMS", () => {
    expect(smsLength("  Pluie   jeudi ")).toBe(11);
    expect(smsLength("[x]")).toBe(5);
    expect(smsHint("a".repeat(150)).over).toBe(false);
    expect(smsHint("a".repeat(151)).label).toContain("trop long");
  });

  it("refuse produit, texte court, aucun canal ou personne", () => {
    expect(sendProblem("Pluie jeudi : semez après.", true, false, some)).toBeNull();
    expect(sendProblem("Épandez 2 l/ha ce soir svp", true, true, some)).toContain("produit");
    expect(sendProblem("court", true, true, some)).toContain("10 caractères");
    expect(sendProblem("Pluie jeudi : semez après.", false, false, some)).toContain("canal");
    expect(sendProblem("Pluie jeudi : semez après.", true, true, { ...some, producers: [] })).toContain("producteur");
  });

  it("prépare les destinataires et résume la semaine", () => {
    expect(audienceBody({ everyone: true, crop: "rice", producers: ["x"] })).toEqual({ everyone: true, crop: "rice", producers: [] });
    expect(forecastTotals([{ day: "2027-01-04", rain_mm: 2.4, tmax_c: 39.6 }, { day: "2027-01-05", rain_mm: null, tmax_c: null }])).toEqual({ rain: 2, peak: 40 });
    expect(dayLabel("2027-01-04")).toBe("Lun");
  });
});
