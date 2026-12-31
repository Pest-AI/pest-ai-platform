import { inFinder, qrMatrix, qrPath } from "../qr";

describe("QR de marque", () => {
  const url = "https://terrain.pestai.africa/a/PAI-SN-7K2M9QXA";

  it("utilise une correction d'erreur plus forte (matrice plus grande) pour porter le logo", () => {
    expect(qrMatrix(url, "H").length).toBeGreaterThanOrEqual(qrMatrix(url, "M").length);
  });

  it("repère les trois carrés de repérage et rien d'autre", () => {
    const n = 33;
    expect(inFinder(0, 0, n)).toBe(true);
    expect(inFinder(n - 1, 0, n)).toBe(true);
    expect(inFinder(0, n - 1, n)).toBe(true);
    expect(inFinder(n - 1, n - 1, n)).toBe(false);
    expect(inFinder(16, 16, n)).toBe(false);
  });

  it("laisse hors du chemin les modules sautés", () => {
    const m = qrMatrix(url, "H");
    const all = qrPath(m, 2).d;
    const without = qrPath(m, 2, (x, y) => inFinder(x, y, m.length)).d;
    expect(without.length).toBeLessThan(all.length);
  });
});
