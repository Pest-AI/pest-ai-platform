import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  apiQuery,
  filtersHref,
  formatCapital,
  isDue,
  prospectInitials,
  readFilters,
  shortName,
  stageInfo,
} from "./prospects";

describe("répertoire des coopératives", () => {
  it("lit les filtres de l'adresse et ignore les valeurs inconnues", () => {
    const f = readFilters({ etape: "interested", filiere: "livestock", femmes: "1", telephone: "avec", vue: "kanban", suivi: "pirate" });
    expect(f).toMatchObject({ stage: "interested", sector: "livestock", women: true, phone: "with", view: "kanban", owner: "" });
    expect(readFilters({ etape: "n'importe", filiere: "x" })).toMatchObject({ stage: "", sector: "", view: "liste" });
  });

  it("traduit les filtres pour l'API", () => {
    const f = readFilters({ q: " Ronkh ", etape: "contacted", suivi: "moi", telephone: "sans", relancer: "1" });
    expect(apiQuery(f)).toEqual({ q: "Ronkh", stage: "contacted", owner: "me", has_phone: false, due: true });
    expect(apiQuery(f, false)).not.toHaveProperty("stage");
    expect(activeFilterCount(f)).toBe(5);
  });

  it("construit l'adresse en changeant un filtre", () => {
    const f = readFilters({ femmes: "1" });
    expect(filtersHref(f, { view: "kanban" })).toBe("/admin/repertoire?vue=kanban&femmes=1");
    expect(filtersHref(f, { women: false })).toBe("/admin/repertoire");
  });

  it("met en forme noms, capital et dates", () => {
    expect(shortName("Société coopérative des maraîchers de Ronkh")).toBe("Des maraîchers de Ronkh");
    expect(shortName("GIE Bokk Jom")).toBe("GIE Bokk Jom");
    expect(shortName("SOCIETE COOPERATIVE FOUTA 1")).toBe("FOUTA 1");
    expect(shortName("Société Coopérative NGALU")).toBe("NGALU");
    expect(prospectInitials("Société coopérative des maraîchers de Ronkh")).toBe("MR");
    expect(formatCapital(1250000)).toBe("1 250 000 F CFA");
    expect(formatCapital(null)).toBe("—");
    expect(isDue("2026-12-20", "2026-12-21")).toBe(true);
    expect(isDue(null, "2026-12-21")).toBe(false);
    expect(stageInfo("inconnue").key).toBe("to_contact");
  });
});
