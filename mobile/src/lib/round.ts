/**
 * « Ma tournée » (app agent V2, 2027) : la tournée du jour vue depuis l'accueil.
 *
 * La tournée reste celle de l'écran Priorités (lot 19E), gardée sur le téléphone sous la même
 * clé. L'accueil y ajoute l'avancement : les visites faites aujourd'hui (fiches de visite créées
 * sur ce téléphone, envoyées ou non) et la prochaine visite, dans l'ordre de passage.
 */
import type { Position } from "./geo";
import type { OutboxOp } from "./outbox";
import type { components } from "./schema";
import { orderStops } from "./tour";

export type Priority = components["schemas"]["Priority"];

/** Jour de la tournée (même calcul que l'écran Priorités). */
export const roundDay = (now = new Date()) => now.toISOString().slice(0, 10);

/** Clé de la tournée du jour sur le téléphone, partagée avec l'écran Priorités. */
export const tourKey = (workspace: string, day = roundDay()) => `pestai:tour:${workspace}:${day}`;

/** Tournée par défaut : les priorités critiques et élevées qui ont une parcelle localisée. */
export function defaultPicked(rows: Priority[]): string[] {
  return rows.filter((r) => r.level !== "medium" && r.parcel?.centroid).map((r) => r.id);
}

/** Écran à ouvrir pour une priorité. */
export function targetPath(p: Priority): string {
  const t = p.target;
  if (t.screen === "diagnostic") return `/diagnostic/${t.id}`;
  if (t.screen === "conversation") return `/conversation/${t.id}`;
  if (t.screen === "itinerary") return `/itineraire/${t.id}`;
  return `/parcelles/${t.id}`;
}

/** Visites faites aujourd'hui sur ce téléphone, dans cet espace. */
export function visitsToday(ops: OutboxOp[], workspace: string, day = roundDay()) {
  const mine = ops.filter(
    (o) => o.workspace === workspace && o.entity_type === "visit" && o.operation === "create" && o.client_created_at.slice(0, 10) === day && o.status !== "rejected",
  );
  const parcels = new Set(mine.map((o) => String(o.payload.parcel ?? "")).filter(Boolean));
  return { count: mine.length, parcels };
}

export type Round = {
  /** Visites restantes, dans l'ordre de passage. */
  todo: Priority[];
  done: number;
  total: number;
  /** Part faite, de 0 à 100. */
  percent: number;
};

/**
 * Tournée du jour : les priorités choisies (ou la tournée par défaut), moins les parcelles déjà
 * visitées aujourd'hui, dans l'ordre de passage le plus court depuis la position de l'agent.
 */
export function buildRound(rows: Priority[], picked: string[] | null, visited: { count: number; parcels: Set<string> }, start: Position | null): Round {
  const chosen = new Set(picked ?? defaultPicked(rows));
  const left = rows.filter((r) => chosen.has(r.id) && !(r.parcel && visited.parcels.has(r.parcel.id)));
  const stops = left.map((r) => ({ id: r.id, centroid: (r.parcel?.centroid as Position | null) ?? null, row: r }));
  const todo = orderStops(stops, start).map((s) => s.row);
  const done = visited.count;
  const total = done + todo.length;
  return { todo, done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
