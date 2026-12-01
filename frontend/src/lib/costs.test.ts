import { describe, expect, it } from "vitest";

import { lastMonths, monthLabel, pickMonth, tokens, usd, xof } from "./costs";

describe("coûts", () => {
  it("formate les montants, les tokens et l'équivalent FCFA", () => {
    expect(usd(0.7)).toBe("0,70 $");
    expect(usd(0.0042)).toBe("0,0042 $");
    expect(usd(1250)).toBe("1 250 $");
    expect(usd(0)).toBe("0 $");
    expect(usd(null)).toBe("—");
    expect(xof(10, 600)).toBe("≈ 6 000 FCFA");
    expect(xof(10, null)).toBe("");
    expect(tokens(1_250_000)).toBe("1,3 M");
    expect(tokens(850_400)).toBe("850 k");
  });

  it("choisit un mois valide et liste les 12 derniers", () => {
    const today = new Date(Date.UTC(2026, 11, 1));
    expect(pickMonth("2026-11", today)).toBe("2026-11");
    expect(pickMonth("2027-01", today)).toBe("2026-12");
    expect(pickMonth("2026-13", today)).toBe("2026-12");
    expect(lastMonths(today, 3)).toEqual(["2026-12", "2026-11", "2026-10"]);
    expect(monthLabel("2026-12")).toBe("décembre 2026");
  });
});
