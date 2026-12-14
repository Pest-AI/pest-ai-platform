/**
 * Liste unique « Utilisateurs et accès » de la console (lot 23D) : agents terrain et agronomes
 * affectés par PEST AI, filtrés par profil, par accès et par recherche (nom, téléphone, e-mail).
 */

export type PlatformPerson = {
  kind: "agent" | "agronomist";
  id: string;
  status: string;
  employer?: string;
  joined_at?: string | null;
  created_at: string;
  organization: { id: string; name: string; short_name?: string | null };
  user: {
    id: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    email?: string | null;
    account_activated: boolean;
  };
};

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function filterPeople(
  people: PlatformPerson[],
  { profile, status, q }: { profile: string; status: string; q: string },
): PlatformPerson[] {
  const needle = fold(q.trim());
  const digits = q.replace(/\D/g, "");
  return people
    .filter((p) => !profile || p.kind === profile)
    .filter((p) => !status || p.status === status)
    .filter((p) => {
      if (!needle) return true;
      const text = fold(
        `${p.user.first_name} ${p.user.last_name} ${p.user.email ?? ""} ${p.organization.name} ${p.organization.short_name ?? ""}`,
      );
      return text.includes(needle) || (digits.length >= 4 && p.user.phone_number.replace(/\D/g, "").includes(digits));
    })
    .sort(
      (a, b) =>
        Number(b.status === "invited") - Number(a.status === "invited") ||
        `${a.user.last_name} ${a.user.first_name}`.localeCompare(`${b.user.last_name} ${b.user.first_name}`, "fr"),
    );
}

export function peopleCounts(people: PlatformPerson[]) {
  const status: Record<string, number> = {};
  for (const p of people) status[p.status] = (status[p.status] ?? 0) + 1;
  return {
    all: people.length,
    agent: people.filter((p) => p.kind === "agent").length,
    agronomist: people.filter((p) => p.kind === "agronomist").length,
    status,
  };
}
