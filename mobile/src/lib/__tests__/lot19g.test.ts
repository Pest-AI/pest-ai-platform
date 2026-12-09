import { hasPasswordForPin, initials, keepPasswordForPin, maskPhone, peekPasswordForPin, takePasswordForPin, weakPin } from "../pin";

describe("code PIN", () => {
  it("refuse les codes trop simples, comme le serveur", () => {
    for (const code of ["000000", "111111", "123456", "654321", "234567", "121212", "123123", "112233"]) {
      expect(weakPin(code)).toBe("Code trop simple");
    }
    expect(weakPin("12345")).toMatch(/6 chiffres/);
    expect(weakPin("48291a")).toMatch(/6 chiffres/);
    expect(weakPin("482915")).toBeNull();
  });

  it("masque le numéro et forme les initiales", () => {
    expect(maskPhone("+221771234567")).toBe("+221 77 ••• •• 67");
    expect(maskPhone("+33612345678")).toBe("+336 ••• 78");
    expect(initials("awa", "Diop")).toBe("AD");
    expect(initials("", "")).toBe("?");
  });

  it("garde le mot de passe 10 minutes en mémoire, puis l'oublie", () => {
    const t = 1_000_000;
    keepPasswordForPin("secret-test", t);
    expect(hasPasswordForPin(t + 1000)).toBe(true);
    expect(peekPasswordForPin(t + 1000)).toBe("secret-test");
    expect(takePasswordForPin(t + 1000)).toBe("secret-test");
    expect(takePasswordForPin(t + 1000)).toBeNull();
    keepPasswordForPin("secret-test", t);
    expect(peekPasswordForPin(t + 11 * 60_000)).toBeNull();
    expect(takePasswordForPin(t + 11 * 60_000)).toBeNull();
  });
});
