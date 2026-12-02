import { filterCommunes } from "../communes";

const list = [
  {
    code: "podor--guede-village",
    name: "Guédé Village",
    department: "Podor",
    sector_label: "Podor",
  },
  {
    code: "dagana--ross-bethio",
    name: "Ross-Béthio",
    department: "Dagana",
    sector_label: "Delta",
  },
];

describe("recherche de commune", () => {
  it("ignore accents et majuscules, cherche aussi le département", () => {
    expect(filterCommunes(list, "guede").map((c) => c.name)).toEqual([
      "Guédé Village",
    ]);
    expect(filterCommunes(list, "ROSS BET").length).toBe(0);
    expect(filterCommunes(list, "ross-bet").map((c) => c.name)).toEqual([
      "Ross-Béthio",
    ]);
    expect(filterCommunes(list, "dagana")).toHaveLength(1);
    expect(filterCommunes(list, " ")).toHaveLength(2);
  });
});
