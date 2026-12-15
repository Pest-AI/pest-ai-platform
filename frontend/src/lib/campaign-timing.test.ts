import { describe, expect, it } from "vitest";

import {
  type StageEntry,
  currentStage,
  enrolmentParts,
  gaugePercent,
  nextStage,
  startDateFor,
  timeline,
  timingLine,
  withTiming,
} from "./campaign-timing";

const entry = (
  stage: StageEntry["stage"],
  extra: Partial<StageEntry> = {},
): StageEntry => ({
  stage,
  label: stage,
  state: "todo",
  started_on: null,
  ended_on: null,
  planned_days: null,
  elapsed_days: null,
  overdue_days: 0,
  responsible: null,
  ...extra,
});

const journal: StageEntry[] = [
  entry("opening", {
    state: "done",
    started_on: "2026-11-20",
    ended_on: "2026-11-28",
    planned_days: 7,
    elapsed_days: 9,
  }),
  entry("preparation", {
    state: "done",
    started_on: "2026-11-29",
    ended_on: "2026-12-02",
    planned_days: 7,
    elapsed_days: 4,
  }),
  entry("enrolment", {
    state: "current",
    started_on: "2026-12-03",
    planned_days: 21,
    elapsed_days: 25,
    overdue_days: 4,
  }),
  entry("setup"),
  entry("follow"),
  entry("harvest"),
  entry("report", { planned_days: 14 }),
];

describe("frise chronométrée (lot 24F)", () => {
  it("écrit le temps de chaque étape", () => {
    expect(timingLine(journal[0]!)).toBe("Faite en 9 jours");
    expect(timingLine(journal[2]!)).toBe("Depuis le 3 déc. · jour 25 sur 21");
    expect(timingLine(journal[3]!)).toBe("Selon le calendrier");
    expect(timingLine(journal[6]!)).toBe("Prévue : 14 jours");
  });

  it("trouve l'étape en cours et la suivante", () => {
    expect(currentStage(journal)?.stage).toBe("enrolment");
    expect(nextStage(journal)?.stage).toBe("setup");
    const empty = journal.map((e) => entry(e.stage));
    expect(currentStage(empty)).toBeNull();
    expect(nextStage(empty)?.stage).toBe("opening");
  });

  it("ne date jamais une entrée dans le futur", () => {
    expect(startDateFor("2026-11-01", false, "2026-12-14")).toBe("2026-11-01");
    expect(startDateFor("2027-01-10", false, "2026-12-14")).toBe("2026-12-14");
    expect(startDateFor("2026-11-01", true, "2026-12-14")).toBe("2026-12-14");
  });

  it("ajoute le retard et le responsable à la frise", () => {
    const steps = withTiming(
      journal.map((e) => ({
        key: e.stage,
        label: e.label,
        state: "current" as const,
        detail: "",
      })),
      journal,
    );
    expect(steps[2]).toMatchObject({ overdue: 4, owner: "Agent terrain" });
    expect(steps[0]?.overdue).toBe(0);
    const notStarted = withTiming(
      [{ key: "opening", label: "Ouverture", state: "todo", detail: "" }],
      [entry("opening")],
    );
    expect(notStarted[0]?.timing).toBeUndefined();
  });
});

describe("enrôlement en trois volets", () => {
  it("compare au fixé par PEST AI", () => {
    const parts = enrolmentParts({
      organization: { hasZone: true, targetMembers: 150, targetHectares: 80 },
      agents: 2,
      producers: 45,
      accounts: 12,
      parcels: { count: 40, active: 30, toReview: 3, areaHa: 21.37 },
    });
    expect(parts.map((p) => p.done)).toEqual([true, false, false]);
    const [registered, accounts] = parts[1]!.gauges;
    expect(gaugePercent(registered!)).toBe(30);
    expect(accounts?.hint).toBe("12 sur 45 enregistrés");
    expect(parts[2]!.gauges[2]).toMatchObject({
      value: 21.4,
      target: 80,
      unit: "ha",
    });
    expect(parts[2]!.gauges[0]!.hint).toBe("3 à vérifier");
  });

  it("sans objectif : pas de pourcentage, fiche à compléter", () => {
    const parts = enrolmentParts({
      organization: null,
      agents: 0,
      producers: 5,
      accounts: 0,
      parcels: null,
    });
    expect(parts[0]!.done).toBe(false);
    expect(gaugePercent(parts[1]!.gauges[0]!)).toBeNull();
    expect(parts[0]!.gauges[1]!.hint).toBe("Aucun agent affecté");
  });
});

describe("timeline", () => {
  it("met en avant l'étape en cours du journal", () => {
    const steps = journal.map((e) => ({
      key: e.stage,
      label: e.label,
      state: "todo" as const,
      detail: "",
    }));
    steps[1] = { ...steps[1]!, state: "blocked" as never };
    const t = timeline(steps, journal, {
      organization: null,
      agents: null,
      producers: null,
      accounts: null,
      parcels: null,
    });
    expect(t.focus?.key).toBe("enrolment");
    expect(t.next?.stage).toBe("setup");
    expect(t.journalStarted).toBe(true);
    expect(t.started.map((e) => e.stage)).toEqual([
      "opening",
      "preparation",
      "enrolment",
    ]);
    expect(t.parts).toHaveLength(3);
  });
});

describe("ré-enrôlement dans l'enrôlement (lot 24J)", () => {
  it("ajoute la jauge des ré-enrôlés sur la campagne d'avant", () => {
    const parts = enrolmentParts({
      organization: { hasZone: true, targetMembers: 150, targetHectares: 80 },
      agents: 1,
      producers: 60,
      accounts: 10,
      parcels: null,
      roster: { previous: 40, returning: 30, new: 8, left: 2, pending: 20 },
      rosterHref: "/campagnes/c1/enrolement",
    });
    const gauge = parts[1]!.gauges.find((g) => g.label === "Ré-enrôlés")!;
    expect(gaugePercent(gauge)).toBe(75);
    expect(gauge.hint).toBe("8 nouveaux, 2 ne continuent pas, 20 à confirmer");
    expect(parts[1]!.href).toBe("/campagnes/c1/enrolement");
  });
});
