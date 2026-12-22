import { describe, expect, it } from "vitest";

import { confidenceLabel, escalationBadge, waited } from "./diagnostics";

describe("diagnostics", () => {
  it("affiche l'attente en minutes, heures puis jours", () => {
    const now = Date.parse("2026-12-01T12:00:00Z");
    expect(waited("2026-12-01T11:35:00Z", now)).toBe("25 min");
    expect(waited("2026-12-01T06:00:00Z", now)).toBe("6 h");
    expect(waited("2026-11-27T12:00:00Z", now)).toBe("4 j");
  });

  it("borne et arrondit la confiance", () => {
    expect(confidenceLabel(0.824)).toBe("82 %");
    expect(confidenceLabel(1.4)).toBe("100 %");
    expect(confidenceLabel("x")).toBe("—");
  });

  it("annonce la remontée aux principaux (lot 26D)", () => {
    expect(escalationBadge(null)).toBeNull();
    expect(escalationBadge({ escalated: false, hours: 40 })).toBeNull();
    expect(escalationBadge({ escalated: false, hours: 5 })).toEqual({
      tone: "warning",
      text: "Remonte dans 5 h",
    });
    expect(escalationBadge({ escalated: true, hours: 6 })).toEqual({
      tone: "danger",
      text: "Remontée aux principaux · +6 h",
    });
    expect(escalationBadge({ escalated: true, hours: 0 })?.text).toBe(
      "Remontée aux principaux",
    );
  });
});
