import { describe, expect, it } from "vitest";

import {
  ADMIN_NAV,
  ADMIN_SETTINGS,
  AGRONOMY_NAV,
  COOPERATIVE_NAV,
  EDITORIAL_NAV,
  ONG_NAV,
  KNOWLEDGE_TABS,
  activeItem,
  activeTab,
  sectionTabs,
} from "./navigation";

const labelOf = (
  nav: typeof ADMIN_NAV,
  path: string,
  extra = [] as (typeof ADMIN_SETTINGS)[],
) => activeItem(nav, path, extra)?.label ?? null;

describe("navigation du lot 23", () => {
  it("garde 6 entrées au plus par profil", () => {
    for (const nav of [COOPERATIVE_NAV, AGRONOMY_NAV, ADMIN_NAV]) {
      expect(nav.flatMap((s) => s.items).length).toBeLessThanOrEqual(6);
    }
  });

  it("rattache chaque page de la coopérative à sa rubrique", () => {
    expect(labelOf(COOPERATIVE_NAV, "/tableau-de-bord")).toBe("Accueil");
    expect(labelOf(COOPERATIVE_NAV, "/carte")).toBe("Carte");
    expect(labelOf(COOPERATIVE_NAV, "/parcelles")).toBe("Producteurs");
    expect(labelOf(COOPERATIVE_NAV, "/cycles")).toBe("Campagne");
    expect(labelOf(COOPERATIVE_NAV, "/sms")).toBe("Producteurs");
    expect(labelOf(COOPERATIVE_NAV, "/conflits")).toBe("Suivi terrain");
    expect(labelOf(COOPERATIVE_NAV, "/suivi")).toBe("Suivi terrain");
    expect(labelOf(COOPERATIVE_NAV, "/rendements")).toBe("Rapports");
    expect(labelOf(COOPERATIVE_NAV, "/notifications")).toBeNull();
  });

  it("ne confond pas l'accueil de la console avec ses autres pages", () => {
    expect(labelOf(ADMIN_NAV, "/admin")).toBe("Accueil");
    expect(labelOf(ADMIN_NAV, "/admin/carte")).toBe("Carte");
    expect(labelOf(ADMIN_NAV, "/admin/campagnes-types")).toBe("Organisations");
    expect(labelOf(ADMIN_NAV, "/admin/contrats")).toBe("Offres et contrats");
    expect(labelOf(ADMIN_NAV, "/admin/appareils")).toBe(
      "Utilisateurs et accès",
    );
    expect(labelOf(ADMIN_NAV, "/admin/utilisateurs")).toBe(
      "Utilisateurs et accès",
    );
    expect(labelOf(ADMIN_NAV, "/connaissances/communes")).toBe("Agronomie");
    expect(labelOf(ADMIN_NAV, "/admin/sms", [ADMIN_SETTINGS])).toBe(
      "Paramètres",
    );
  });

  it("garde toutes les pages accessibles en onglets", () => {
    const tabs =
      AGRONOMY_NAV.flatMap((s) => s.items).find(
        (i) => i.label === "Référentiels",
      )?.tabs ?? [];
    expect(activeTab(tabs, "/connaissances/itineraires")?.label).toBe(
      "Itinéraires",
    );
    expect(activeTab(tabs, "/connaissances")?.label).toBe(
      "Base de connaissances",
    );
  });
});

describe("onglets des référentiels dans la console (lot 33)", () => {
  it("montre Variétés, Calendriers… sur les pages des référentiels", () => {
    const item = activeItem(ADMIN_NAV, "/connaissances/varietes");
    const tabs = sectionTabs(item, "/connaissances/varietes", true);
    expect(tabs).toBe(KNOWLEDGE_TABS);
    expect(tabs?.map((t) => t.label)).toContain("Variétés");
    expect(activeTab(tabs ?? [], "/connaissances/calendriers")?.label).toBe(
      "Calendriers",
    );
  });

  it("garde les onglets Agronomie ailleurs dans la console", () => {
    const item = activeItem(ADMIN_NAV, "/diagnostics");
    expect(
      sectionTabs(item, "/diagnostics", true)?.map((t) => t.label),
    ).toContain("Référentiels");
  });

  it("ne change rien pour un agronome", () => {
    const item = activeItem(AGRONOMY_NAV, "/connaissances/varietes");
    expect(sectionTabs(item, "/connaissances/varietes", false)).toBe(
      item?.tabs,
    );
  });

  it("espace programme : accueil et coopératives (lot 43A)", () => {
    expect(labelOf(ONG_NAV, "/programme")).toBe("Accueil");
    expect(labelOf(ONG_NAV, "/programme/cooperatives")).toBe("Coopératives");
    expect(labelOf(ONG_NAV, "/programme/cadre/abc")).toBe("Cadre de résultats");
    expect(labelOf(ONG_NAV, "/programme/rapports/abc")).toBe(
      "Rapports bailleurs",
    );
  });
});

describe("ressources du site (lot Ressources)", () => {
  it("range la rédaction dans Organisations, et réduit la console d'un rédacteur à elle", () => {
    const orgs = ADMIN_NAV.flatMap((s) => s.items).find((i) => i.label === "Organisations");
    expect(activeTab(orgs?.tabs ?? [], "/admin/ressources/abc")?.label).toBe("Ressources du site");
    expect(EDITORIAL_NAV.flatMap((s) => s.items).map((i) => i.href)).toEqual(["/admin/ressources"]);
  });
});
