import { fontFor } from "../../components/ui";
import { fonts } from "../../theme";

describe("fontFor (Outfit, 2027)", () => {
  it("prend la demi-grasse pour 600 et la grasse à partir de 700", () => {
    expect(fontFor("700").fontFamily).toContain(fonts.heavy);
    expect(fontFor("bold").fontFamily).toContain(fonts.heavy);
    expect(fontFor("600").fontFamily).toContain(fonts.bold);
    expect(fontFor("600").fontFamily).not.toContain(fonts.heavy);
  });
  it("garde la famille normale sinon", () => {
    expect(fontFor().fontFamily).toContain(fonts.sans);
    expect(fontFor("400").fontFamily).toContain(fonts.sans);
    expect(fontFor("normal").fontFamily).not.toContain(fonts.bold);
  });
  it("prend la graisse légère pour 300", () => {
    expect(fontFor("300").fontFamily).toContain(fonts.light);
  });
  it("prend la graisse moyenne pour 500", () => {
    expect(fontFor("500").fontFamily).toContain(fonts.medium);
    expect(fontFor("500").fontWeight).toBe("normal");
  });
  it("garde la police à chasse fixe", () => {
    expect(fontFor("700", true).fontFamily).toBe(fonts.mono);
  });
});
