import { ago, hectares } from "../format";

describe("ago", () => {
  const now = new Date("2026-12-08T12:00:00Z").getTime();
  it("donne un temps court", () => {
    expect(ago("2026-12-08T11:59:50Z", now)).toBe("à l'instant");
    expect(ago("2026-12-08T11:40:00Z", now)).toBe("20 min");
    expect(ago("2026-12-08T09:00:00Z", now)).toBe("3 h");
    expect(ago("2026-12-06T12:00:00Z", now)).toBe("2 j");
  });
  it("ne donne jamais de durée négative", () => {
    expect(ago("2026-12-08T13:00:00Z", now)).toBe("à l'instant");
  });
});

describe("hectares", () => {
  it("écrit les hectares à la française", () => {
    expect(hectares(5200).replace(/\s/g, " ")).toBe("0,52 ha");
    expect(hectares(125000).replace(/\s/g, " ")).toBe("12,5 ha");
    expect(hectares(0)).toBe("0 ha");
  });
});
