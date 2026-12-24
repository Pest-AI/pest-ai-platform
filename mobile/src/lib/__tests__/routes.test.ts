import { ENROL_ROUTE, VISIT_START_ROUTE, visitRoute } from "../routes";

describe("routes des actions de l'agent", () => {
  it("le bouton Enrôler ouvre l'enrôlement d'une parcelle", () => {
    expect(ENROL_ROUTE).toBe("/parcelles/nouvelle");
  });

  it("une visite sans parcelle renvoie vers la liste des parcelles", () => {
    expect(visitRoute()).toBe(VISIT_START_ROUTE);
    expect(visitRoute("")).toBe("/parcelles");
    expect(visitRoute(null)).toBe("/parcelles");
  });

  it("une visite avec parcelle passe la parcelle à l'écran", () => {
    expect(visitRoute("abc")).toEqual({
      pathname: "/visites/nouvelle",
      params: { parcelle: "abc" },
    });
  });
});
