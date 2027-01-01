import { isEmptyReport, reportLabel, reportPayload, toggleSign } from "../field-report";

describe("ce que j'ai vu (ADR-0013)", () => {
  it("coche et décoche dans l'ordre de la liste", () => {
    expect(toggleSign(["water"], "spots")).toEqual(["spots", "water"]);
    expect(toggleSign(["spots", "water"], "spots")).toEqual(["water"]);
  });

  it("refuse un relevé vide et nettoie la note", () => {
    expect(isEmptyReport({ signs: [], extent: "", note: "   " })).toBe(true);
    expect(isEmptyReport({ signs: [], extent: "few", note: "" })).toBe(false);
    expect(reportPayload({ signs: ["rot"], extent: "", note: "  bord du canal " })).toEqual({ signs: ["rot"], extent: "", note: "bord du canal" });
  });

  it("donne un libellé court pour la file d'envoi", () => {
    expect(reportLabel({ signs: ["spots", "rot"], extent: "patch", note: "" })).toBe("Ce que j'ai vu : 2 signes, une tache dans le champ");
    expect(reportLabel({ signs: [], extent: "", note: "x" })).toBe("Ce que j'ai vu");
  });
});
