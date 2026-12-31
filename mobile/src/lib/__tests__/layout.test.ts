import { FRAME_MAX, kindFor, layoutFor } from "../layout";

describe("forme d'app mobile selon l'appareil", () => {
  it("téléphone : tout l'écran", () => {
    expect(layoutFor(390)).toEqual({ width: 390, kind: "phone", textScale: 1 });
  });

  it("tablette : colonne plus large, textes un peu plus grands", () => {
    const l = layoutFor(1024);
    expect(l.kind).toBe("tablet");
    expect(l.width).toBe(FRAME_MAX.tablet);
    expect(l.textScale).toBeGreaterThan(1);
    expect(layoutFor(720).width).toBe(720); // petite tablette : toute la largeur
  });

  it("ordinateur : colonne de téléphone centrée", () => {
    expect(kindFor(1440)).toBe("desktop");
    expect(layoutFor(1440).width).toBe(480);
    expect(layoutFor(1440).textScale).toBe(1);
  });
});
