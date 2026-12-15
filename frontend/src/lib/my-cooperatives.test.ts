import { describe, expect, it } from "vitest";

import {
  type CoopCard,
  badge,
  counters,
  gauges,
  headline,
  leadLine,
  primaryAction,
  stageLine,
} from "./my-cooperatives";

function card(over: Partial<CoopCard> = {}): CoopCard {
  return {
    id: "o1",
    name: "Coop Guédé",
    zone: "Vallée du Fleuve",
    place: "Podor",
    state: "late",
    campaign: {
      id: "c1",
      name: "Contre-saison froide",
      status: "active",
      start_date: "2026-10-01",
      stage: {
        code: "enrolment",
        label: "Enrôlement",
        position: 3,
        elapsed_days: 44,
        planned_days: 21,
        overdue_days: 23,
      },
      stage_count: 7,
    },
    producers: 13,
    target_members: 15,
    area_m2: 92000,
    target_hectares: 12,
    returning: null,
    diagnostics_waiting: 2,
    diagnostics_urgent: 1,
    late_cycles: 8,
    help_open: 1,
    lead: null,
    mine: true,
    ...over,
  } as CoopCard;
}

describe("cartes Mes coopératives", () => {
  it("badge et ligne d'étape", () => {
    expect(badge(card())).toEqual({ label: "Retard 23 j", tone: "warning" });
    expect(stageLine(card())).toBe(
      "Étape 3 sur 7 : Enrôlement, jour 44 sur 21",
    );
    expect(badge(card({ state: "yours" })).label).toBe("À vous");
    expect(stageLine(card({ campaign: null, state: "no_campaign" }))).toBe(
      "Aucune campagne en cours ni prévue",
    );
  });

  it("jauges face aux objectifs, ré-enrôlés d'abord", () => {
    const g = gauges(card());
    expect(g.map((x) => x.label)).toEqual(["Producteurs", "Surface couverte"]);
    expect(g[0]).toEqual({ label: "Producteurs", value: "13 / 15", pct: 87 });
    expect(g[1]).toEqual({
      label: "Surface couverte",
      value: "9,2 / 12 ha",
      pct: 77,
    });
    const back = gauges(
      card({
        returning: {
          previous_campaign: "Hivernage",
          previous: 48,
          returning: 42,
        },
      }),
    );
    expect(back[0]).toEqual({ label: "Ré-enrôlés", value: "42 / 48", pct: 88 });
    const free = gauges(card({ target_members: null, target_hectares: null }));
    expect(free[0]).toEqual({ label: "Producteurs", value: "13", pct: null });
  });

  it("compteurs, action et sous-titre", () => {
    const c = counters(card());
    expect(c[0]).toEqual({ label: "diagnostics", value: 2, alert: true });
    expect(c[2]?.label).toBe("demande d'aide");
    expect(primaryAction(card({ state: "yours" }))).toEqual({
      label: "Préparer la campagne",
      next: "/campagnes/c1",
      gold: true,
    });
    expect(primaryAction(card()).next).toBe("/tableau-de-bord");
    expect(
      headline([card({ state: "yours" }), card(), card({ state: "on_time" })]),
    ).toBe(
      "3 coopératives suivies, dont 1 en préparation de campagne : c'est à vous d'agir, 1 en retard.",
    );
    expect(headline([])).toBe("Aucune coopérative ne vous est encore confiée.");
  });

  it("vue Toutes de l'agronome principal", () => {
    const other = card({ state: "yours", mine: false, lead: "Awa Ndiaye" });
    expect(badge(other)).toEqual({ label: "En préparation", tone: "warning" });
    expect(primaryAction(other).next).toBe("/tableau-de-bord");
    expect(leadLine(other)).toBe("Référent : Awa Ndiaye");
    expect(leadLine(card({ mine: false }))).toBe("Sans référent");
    expect(leadLine(card())).toBe("Vous êtes le référent");
    expect(headline([other])).toBe("1 coopérative suivie.");
  });
});
