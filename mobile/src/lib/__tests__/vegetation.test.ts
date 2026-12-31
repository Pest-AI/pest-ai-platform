jest.mock("@/lib/client", () => ({ api: {} }));

import { NO_CROP_COLOR, NO_IMAGE_COLOR, UNTRACKED_COLOR, classOf, cropPalette, formatIndex, layerTints, type VegetationRow } from "../vegetation";

const row = (over: Partial<VegetationRow>): VegetationRow =>
  ({ id: "p1", agroid: null, local_name: "", crop: "Riz", area_m2: null, state: "stable", observed_on: null, status: null, ndvi_mean: null, ndmi_mean: null, ndwi_mean: null, valid_pixel_pct: null, change_pct: null, ...over }) as VegetationRow;

describe("végétation", () => {
  it("classe le NDVI avec les seuils du Web OS", () => {
    expect(classOf("ndvi", 0.1)?.label).toBe("Très faible");
    expect(classOf("ndvi", 0.5)?.label).toBe("Bonne");
    expect(classOf("ndvi", 0.8)?.label).toBe("Dense");
    expect(classOf("ndvi", null)).toBeNull();
  });

  it("garde une couleur fixe par culture connue, une couleur de réserve sinon", () => {
    const p = cropPalette(["Oignon", "Riz paddy", "Sorgho"]);
    expect(p["Riz paddy"]).toBe(cropPalette(["Riz"]).Riz);
    expect(p.Sorgho).toBeTruthy();
    expect(p.Sorgho).not.toBe(p.Oignon);
  });

  it("colore les parcelles selon la couche", () => {
    const by = { a: row({ id: "a", ndvi_mean: 0.7 }), b: row({ id: "b" }) };
    expect(layerTints("status", ["a"], by, "ndvi", {})).toBeUndefined();
    const veg = layerTints("vegetation", ["a", "b", "c"], by, "ndvi", {})!;
    expect(veg.a).toBe(classOf("ndvi", 0.7)!.color);
    expect(veg.b).toBe(NO_IMAGE_COLOR);
    expect(veg.c).toBe(UNTRACKED_COLOR);
    const crop = layerTints("crop", ["a", "c"], by, "ndvi", { Riz: "#123456" })!;
    expect(crop.a).toBe("#123456");
    expect(crop.c).toBe(NO_CROP_COLOR);
  });

  it("écrit les indices à la française", () => {
    expect(formatIndex(0.624)).toBe("0,62");
    expect(formatIndex(null)).toBe("—");
  });
});
