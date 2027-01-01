/**
 * Liste des demandes d'aide (agent, 2027) : ce qui attend depuis plus d'un jour d'abord, puis
 * celles du jour ; décompte par sujet pour filtrer. Logique pure, testée sans écran.
 */
import type { HelpRequest } from "@/lib/producer";

export const WAIT_LIMIT_H = 24;

export const TOPIC_ORDER = ["plant", "water", "inputs", "harvest", "other"] as const;
export const TOPIC_SHORT: Record<string, string> = {
  plant: "Plante",
  water: "Eau",
  inputs: "Intrants",
  harvest: "Récolte",
  other: "Autre",
};

export function hoursWaiting(r: Pick<HelpRequest, "created_at">, now = Date.now()): number {
  return Math.max(0, (now - new Date(r.created_at).getTime()) / 3_600_000);
}

/** Décompte des demandes par sujet, dans l'ordre d'affichage, sans les sujets absents. */
export function topicCounts(rows: Pick<HelpRequest, "topic">[]): { topic: string; count: number }[] {
  const n = new Map<string, number>();
  for (const r of rows) {
    const t = (TOPIC_ORDER as readonly string[]).includes(r.topic) ? r.topic : "other";
    n.set(t, (n.get(t) ?? 0) + 1);
  }
  return TOPIC_ORDER.filter((t) => n.has(t)).map((t) => ({ topic: t, count: n.get(t) ?? 0 }));
}

export type HelpGroup = { key: string; title: string; late: boolean; rows: HelpRequest[] };

/**
 * À traiter : « En attente depuis plus d'un jour » (la plus ancienne d'abord), puis
 * « Aujourd'hui » (la plus récente d'abord). Traitées : la plus récente d'abord, un seul groupe.
 */
export function groupRequests(rows: HelpRequest[], tab: "open" | "handled", now = Date.now()): HelpGroup[] {
  if (tab === "handled") {
    const done = rows.filter((r) => r.status !== "open").sort((a, b) => b.created_at.localeCompare(a.created_at));
    return done.length ? [{ key: "done", title: "Traitées", late: false, rows: done }] : [];
  }
  const open = rows.filter((r) => r.status === "open");
  const late = open.filter((r) => hoursWaiting(r, now) >= WAIT_LIMIT_H).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const fresh = open.filter((r) => hoursWaiting(r, now) < WAIT_LIMIT_H).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const out: HelpGroup[] = [];
  if (late.length) out.push({ key: "late", title: "En attente depuis plus d'un jour", late: true, rows: late });
  if (fresh.length) out.push({ key: "today", title: "Dernières 24 heures", late: false, rows: fresh });
  return out;
}

/** « La plus ancienne attend depuis 2 j », ou rien. */
export function oldestLine(rows: HelpRequest[], now = Date.now()): string {
  const open = rows.filter((r) => r.status === "open");
  if (!open.length) return "";
  const h = Math.max(...open.map((r) => hoursWaiting(r, now)));
  if (h < 1) return "Toutes arrivées il y a moins d'une heure";
  const label = h < 24 ? `${Math.round(h)} h` : `${Math.round(h / 24)} j`;
  return `La plus ancienne attend depuis ${label}`;
}
