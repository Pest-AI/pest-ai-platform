import { describe, expect, it } from "vitest";

import { ADMIN_NAV, ADMIN_SETTINGS, AGRONOMY_NAV, COOPERATIVE_NAV, activeItem, activeTab } from "./navigation";

const labelOf = (nav: typeof ADMIN_NAV, path: string, extra = [] as (typeof ADMIN_SETTINGS)[]) =>
  activeItem(nav, path, extra)?.label ?? null;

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
    expect(labelOf(ADMIN_NAV, "/admin/appareils")).toBe("Utilisateurs et accès");
    expect(labelOf(ADMIN_NAV, "/admin/utilisateurs")).toBe("Utilisateurs et accès");
    expect(labelOf(ADMIN_NAV, "/connaissances/communes")).toBe("Agronomie");
    expect(labelOf(ADMIN_NAV, "/admin/sms", [ADMIN_SETTINGS])).toBe("Paramètres");
  });

  it("garde toutes les pages accessibles en onglets", () => {
    const tabs = AGRONOMY_NAV.flatMap((s) => s.items).find((i) => i.label === "Référentiels")?.tabs ?? [];
    expect(activeTab(tabs, "/connaissances/itineraires")?.label).toBe("Itinéraires");
    expect(activeTab(tabs, "/connaissances")?.label).toBe("Base de connaissances");
  });
});
