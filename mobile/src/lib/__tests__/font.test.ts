import { fontFor } from "../../components/ui";
import { fonts } from "../../theme";

describe("fontFor", () => {
  it("prend la famille grasse à partir de 600", () => {
    expect(fontFor("700").fontFamily).toContain(fonts.bold);
    expect(fontFor("bold").fontFamily).toContain(fonts.bold);
    expect(fontFor("600").fontFamily).toContain(fonts.bold);
  });
  it("garde la famille normale sinon", () => {
    expect(fontFor().fontFamily).toContain(fonts.sans);
    expect(fontFor("400").fontFamily).toContain(fonts.sans);
    expect(fontFor("normal").fontFamily).not.toContain(fonts.bold);
  });
  it("garde la police à chasse fixe", () => {
    expect(fontFor("700", true).fontFamily).toBe(fonts.mono);
  });
});
