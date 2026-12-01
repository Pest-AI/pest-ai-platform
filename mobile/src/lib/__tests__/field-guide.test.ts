import { type FieldGuide, normalize, suggest, zoneOf } from "../field-guide";

const issue = (
  code: string,
  name: string,
  leaf: string,
  extra: Partial<FieldGuide["crops"][number]["issues"][number]> = {},
) => ({
  code,
  name,
  name_wo: "",
  issue_type: "Insecte",
  validated: true,
  symptoms: { leaf },
  distinguishing: "",
  photo_guidance: "",
  advice: `Gestes pour ${name}`,
  zones: {},
  ...extra,
});

const guide: FieldGuide = {
  version: "1",
  symptoms: [
    {
      code: "larvae_seen",
      label: "Chenilles ou larves visibles",
      keywords: ["chenille", "larve", "galerie"],
    },
    {
      code: "yellowing",
      label: "Jaunissement des feuilles",
      keywords: ["jaun"],
    },
    { code: "wilting", label: "Flétrissement", keywords: ["fletri"] },
  ],
  parts: [],
  zones: [
    { code: "niayes", name: "Niayes", bbox: [-17.6, 14.55, -16.25, 16.1] },
    { code: "vfs", name: "Vallée", bbox: [-16.6, 15.3, -11.3, 16.75] },
  ],
  crops: [
    {
      code: "tomato",
      name: "Tomate",
      issues: [
        issue(
          "tuta",
          "Mineuse de la tomate",
          "Galeries translucides dans les folioles",
          {
            zones: {
              vfs: {
                presence: "present",
                importance: "high",
                risk_months: [12],
              },
            },
          },
        ),
        issue("tylcv", "TYLCV", "Jaunissement et enroulement des feuilles"),
        issue("fletri", "Flétrissement bactérien", "Flétrissement brutal", {
          zones: {
            vfs: { presence: "absent", importance: "", risk_months: [] },
          },
        }),
      ],
    },
  ],
};

describe("aide de terrain", () => {
  it("normalise les accents", () => {
    expect(normalize("Flétrissement Été")).toBe("fletrissement ete");
  });

  it("situe la parcelle dans sa zone", () => {
    expect(zoneOf(guide, [-15.0, 16.5])).toBe("vfs");
    expect(zoneOf(guide, [-16.9, 15.0])).toBe("niayes");
    expect(zoneOf(guide, [-12, 12])).toBeNull();
  });

  it("propose ce qui correspond aux symptômes cochés", () => {
    const rows = suggest(guide, {
      crop: "tomato",
      zone: "vfs",
      month: 12,
      part: "leaf",
      symptoms: ["larvae_seen", "yellowing"],
    });
    expect(rows.map((r) => r.code)).toEqual(["tuta", "tylcv"]);
    expect(rows[0]?.atRisk).toBe(true);
    expect(rows[0]?.matched).toEqual(["Chenilles ou larves visibles"]);
  });

  it("écarte un problème absent de la zone et se tait sans symptôme", () => {
    expect(
      suggest(guide, {
        crop: "tomato",
        zone: "vfs",
        month: 1,
        part: "leaf",
        symptoms: ["wilting"],
      }),
    ).toEqual([]);
    expect(
      suggest(guide, {
        crop: "tomato",
        zone: "niayes",
        month: 1,
        part: "leaf",
        symptoms: ["wilting"],
      })[0]?.code,
    ).toBe("fletri");
    expect(
      suggest(guide, { crop: "tomato", month: 1, part: "leaf", symptoms: [] }),
    ).toEqual([]);
    expect(
      suggest(guide, {
        crop: "rice",
        month: 1,
        part: "leaf",
        symptoms: ["yellowing"],
      }),
    ).toEqual([]);
  });
});
