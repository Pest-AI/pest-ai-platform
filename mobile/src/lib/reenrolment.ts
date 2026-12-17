/**
 * Ré-enrôlement d'une campagne à l'autre (lot 24J).
 *
 * L'agent voit les producteurs de la coopérative, ceux de la campagne précédente en tête, et
 * marque d'un geste « Continue » ou « Ne continue pas » ; les nouveaux se confirment aussi.
 * Chaque geste part par la file d'envoi (hors ligne possible) ; la liste affichée applique tout
 * de suite les gestes encore en attente.
 */
import type { components } from "./schema";

export type Roster = components["schemas"]["CampaignRoster"];
export type RosterRow = Roster["producers"][number];
export type Decision = "enrolled" | "left";
type CampaignLike = { id: string; name: string; status: string; start_date: string; is_archived?: boolean };
type PendingOp = { entity_type: string; params: Record<string, string>; payload: Record<string, unknown>; status: string };

/** La campagne à ré-enrôler : la plus récente qui n'est pas clôturée (en cours, puis prévue). */
export function campaignToEnrol<T extends CampaignLike>(campaigns: T[]): T | null {
  const open = campaigns.filter((c) => c.status !== "closed" && !c.is_archived);
  open.sort((a, b) => b.start_date.localeCompare(a.start_date));
  return open.find((c) => c.status === "active") ?? open[0] ?? null;
}

/** Gestes encore dans la file d'envoi pour cette campagne : producteur → décision. */
export function queuedDecisions(ops: PendingOp[], campaignId: string): Map<string, Decision> {
  const out = new Map<string, Decision>();
  for (const op of ops) {
    if (op.entity_type !== "campaign_enrolment" || op.status !== "pending") continue;
    if (op.params.campaign !== campaignId) continue;
    const producer = String(op.payload.producer ?? "");
    const status = op.payload.status as Decision;
    if (producer && (status === "enrolled" || status === "left")) out.set(producer, status);
  }
  return out;
}

/** La liste vue par l'agent : décisions du serveur, puis ses gestes en attente par-dessus. */
export function withQueued(roster: Roster, queued: Map<string, Decision>): Roster {
  const producers = roster.producers.map((row) => {
    const q = queued.get(row.producer.id);
    return q ? { ...row, status: q } : row;
  });
  const counts = {
    previous: roster.counts.previous,
    returning: producers.filter((r) => r.previous && r.status === "enrolled").length,
    new: producers.filter((r) => !r.previous && r.status === "enrolled").length,
    left: producers.filter((r) => r.status === "left").length,
    pending: producers.filter((r) => r.status === "pending").length,
  };
  return { ...roster, producers, counts };
}

/** Filtre de la liste : à confirmer d'abord, puis tous. */
export function filterRows(rows: RosterRow[], filter: "pending" | "all", q = ""): RosterRow[] {
  const term = q.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (filter === "all" || r.status === "pending") &&
      (!term ||
        `${r.producer.first_name} ${r.producer.last_name} ${r.producer.locality} ${r.producer.section}`
          .toLowerCase()
          .includes(term)),
  );
}
