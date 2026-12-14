import { describe, expect, it } from "vitest";

import { type PlatformPerson, filterPeople, peopleCounts } from "./platform-people";

const person = (kind: PlatformPerson["kind"], first: string, last: string, status = "active", extra = {}): PlatformPerson => ({
  kind,
  id: `${first}-${last}`,
  status,
  created_at: "2026-12-01",
  organization: { id: "o", name: "Coopérative agricole de Guédé", short_name: "Coop Guédé" },
  user: { id: first, first_name: first, last_name: last, phone_number: "+221770000402", account_activated: true, ...extra },
});

const people = [
  person("agent", "Moussa", "Ndiaye"),
  person("agronomist", "Déthié", "Gueye", "active", { email: "dethie@pestai.africa" }),
  person("agent", "Awa", "Diop", "invited"),
];

describe("utilisateurs et accès", () => {
  it("filtre par profil et par accès", () => {
    expect(filterPeople(people, { profile: "agent", status: "", q: "" }).map((p) => p.user.first_name)).toEqual([
      "Awa",
      "Moussa",
    ]);
    expect(filterPeople(people, { profile: "", status: "invited", q: "" })).toHaveLength(1);
  });

  it("cherche sans tenir compte des accents, par e-mail ou par téléphone", () => {
    expect(filterPeople(people, { profile: "", status: "", q: "dethie" })[0]?.user.last_name).toBe("Gueye");
    expect(filterPeople(people, { profile: "", status: "", q: "pestai.africa" })).toHaveLength(1);
    expect(filterPeople(people, { profile: "", status: "", q: "0004" })).toHaveLength(3);
  });

  it("met les invitations en attente en tête et compte par profil", () => {
    expect(filterPeople(people, { profile: "", status: "", q: "" })[0]?.status).toBe("invited");
    expect(peopleCounts(people)).toMatchObject({ all: 3, agent: 2, agronomist: 1, status: { active: 2, invited: 1 } });
  });
});
