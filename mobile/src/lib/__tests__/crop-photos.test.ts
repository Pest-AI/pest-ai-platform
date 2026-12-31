import { photoKeyFor } from "../crop-photos";

describe("photos des visites", () => {
  it("prend la culture citée", () => {
    expect(photoKeyFor("Riz · Désherbage en retard (6 j)")).toBe("riz");
    expect(photoKeyFor("Pyriculariose probable · gravité forte")).toBe("riz");
    expect(photoKeyFor("Mildiou sur tomate")).toBe("tomate");
    expect(photoKeyFor("Oignon : thrips")).toBe("oignon");
    expect(photoKeyFor("Maïs : chenille")).toBe("mais");
  });
  it("sinon une photo de champ, variée selon le rang", () => {
    expect(photoKeyFor("Demande d'aide : plante malade", 0)).toBe("champ");
    expect(photoKeyFor("Contour à vérifier", 1)).toBe("riz");
  });
});
