import { describe, expect, it } from "vitest";

import { isCollapsed, SIDEBAR_COOKIE, sidebarCookie } from "./sidebar";

describe("barre latérale réduite (lot 26F)", () => {
  it("lit l'état depuis le cookie", () => {
    expect(isCollapsed("collapsed")).toBe(true);
    expect(isCollapsed("expanded")).toBe(false);
    expect(isCollapsed(undefined)).toBe(false);
    expect(isCollapsed("")).toBe(false);
  });

  it("écrit un cookie d'un an, valable sur tout le site", () => {
    const reduced = sidebarCookie(true);
    expect(reduced.startsWith(`${SIDEBAR_COOKIE}=collapsed;`)).toBe(true);
    expect(reduced).toContain("path=/");
    expect(reduced).toContain(`max-age=${60 * 60 * 24 * 365}`);
    expect(sidebarCookie(false).startsWith(`${SIDEBAR_COOKIE}=expanded;`)).toBe(
      true,
    );
  });
});
