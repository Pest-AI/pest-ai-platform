import { describe, expect, it } from "vitest";

import { isCarrier, pickProgram, showCount, showHectares } from "./programs";

describe("espace programme (lot 43A)", () => {
  it("affiche « Masqué » pour un chiffre sous 5 personnes", () => {
    expect(showCount({ value: null, masked: true })).toBe("Masqué");
    expect(showCount({ value: 1231, masked: false })).toBe(
      "1 231".replace(" ", "\u202f"),
    );
    expect(showCount({ value: 58, masked: false }, " %")).toBe("58 %");
    expect(showCount(undefined)).toBe("—");
  });

  it("masque la surface quand l'API ne la donne pas", () => {
    expect(showHectares(null)).toBe("Masqué");
    expect(showHectares(12.5)).toBe("12,5 ha");
  });

  it("reconnaît les organisations porteuses", () => {
    expect(isCarrier("ngo")).toBe(true);
    expect(isCarrier("institution")).toBe(true);
    expect(isCarrier("cooperative")).toBe(false);
    expect(isCarrier(undefined)).toBe(false);
  });

  it("choisit le programme demandé, sinon le premier en cours", () => {
    const programs = [
      { id: "a", status: "closed" },
      { id: "b", status: "active" },
    ];
    expect(pickProgram(programs, "a")?.id).toBe("a");
    expect(pickProgram(programs, "zzz")?.id).toBe("b");
    expect(pickProgram(programs)?.id).toBe("b");
    expect(pickProgram([], null)).toBeNull();
  });
});
