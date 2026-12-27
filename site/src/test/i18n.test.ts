import { describe, expect, it } from "vitest";
import { basePath, counterpart, enPath, localeOf, localize } from "@/i18n";

describe("langues du site", () => {
  it("déduit la langue de l'adresse", () => {
    expect(localeOf("/")).toBe("fr");
    expect(localeOf("/produit")).toBe("fr");
    expect(localeOf("/en")).toBe("en");
    expect(localeOf("/en/produit")).toBe("en");
    expect(localeOf("/entreprise")).toBe("fr");
  });

  it("passe d'une langue à l'autre", () => {
    expect(basePath("/en")).toBe("/");
    expect(basePath("/en/offres")).toBe("/offres");
    expect(enPath("/")).toBe("/en");
    expect(counterpart("/")).toBe("/en");
    expect(counterpart("/en")).toBe("/");
  });

  it("garde le français pour une page sans version anglaise", () => {
    expect(localize("/mentions-legales", "en")).toBe("/mentions-legales");
    expect(localize("/", "en")).toBe("/en");
    expect(localize("/", "fr")).toBe("/");
    expect(counterpart("/mentions-legales")).toBeNull();
  });
});
