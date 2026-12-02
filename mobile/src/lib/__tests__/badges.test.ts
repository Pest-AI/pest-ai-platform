import { badgeText, countOf, urgentOf } from "../badges";

describe("pastilles des raccourcis (lot 8)", () => {
  const b = { unread: { help_request: 3, diagnostic_answered: 1 }, urgent: { help_request: 1 } };
  it("compte les nouveautés d'un raccourci", () => {
    expect(countOf(b, ["help_request"])).toBe(3);
    expect(countOf(b, ["help_reply"])).toBe(0);
    expect(countOf(null, ["help_request"])).toBe(0);
    expect(urgentOf(b, ["help_request"])).toBe(true);
    expect(urgentOf(b, ["diagnostic_answered"])).toBe(false);
  });
  it("écrit la pastille", () => {
    expect(badgeText(0)).toBeNull();
    expect(badgeText(4)).toBe("4");
    expect(badgeText(12)).toBe("9+");
  });
});
