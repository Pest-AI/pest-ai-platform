/**
 * Mon programme (ADR-0016) : tri des tâches du programme de campagne en onglets
 * (Fait, Semaine, Plus tard) et regroupement par village. Logique pure, testée sans écran.
 */
import type { components } from "@/lib/schema";

export type MyPlan = components["schemas"]["MyPlan"];
export type PlanTask = components["schemas"]["PlanTask"];
export type PlanTab = "done" | "week" | "later";

export type PlanGroup = { village: string; tasks: PlanTask[] };

const DAY = 86_400_000;

function toDay(iso: string): number {
  const [y = 1970, m = 1, d = 1] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
}

/** Fin de la semaine en cours (dimanche) au format AAAA-MM-JJ. */
export function weekEnd(today: string): string {
  const day = toDay(today);
  const weekday = (new Date(day * DAY).getUTCDay() + 6) % 7; // lundi = 0
  return new Date((day + 6 - weekday) * DAY).toISOString().slice(0, 10);
}

/** En retard : pas faite et échéance passée (calculé sur le téléphone, la date locale fait foi). */
export function isLate(task: PlanTask, today: string): boolean {
  return task.status !== "done" && task.status !== "cancelled" && task.due_on < today;
}

/** L'onglet d'une tâche : faite, à faire cette semaine (ou en retard), ou plus tard. */
export function tabOf(task: PlanTask, today: string): PlanTab | null {
  if (task.status === "cancelled") return null;
  if (task.status === "done") return "done";
  return task.starts_on <= weekEnd(today) ? "week" : "later";
}

/** Tâches d'un onglet, triées : en retard d'abord, puis par échéance. */
export function tasksFor(tasks: PlanTask[], tab: PlanTab, today: string): PlanTask[] {
  return tasks
    .filter((t) => tabOf(t, today) === tab)
    .sort((a, b) => {
      if (tab === "done") return b.due_on.localeCompare(a.due_on);
      const la = isLate(a, today);
      if (la !== isLate(b, today)) return la ? -1 : 1;
      return a.due_on.localeCompare(b.due_on) || a.title.localeCompare(b.title);
    });
}

/** Regroupe par village ; les tâches sans village (étapes, objectifs) viennent d'abord. */
export function byVillage(tasks: PlanTask[]): PlanGroup[] {
  const groups = new Map<string, PlanTask[]>();
  for (const t of tasks) {
    const key = t.village.trim();
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b, "fr")))
    .map(([village, list]) => ({ village, tasks: list }));
}

/** Nombre de tâches par onglet. */
export function counts(tasks: PlanTask[], today: string): Record<PlanTab, number> {
  const out: Record<PlanTab, number> = { done: 0, week: 0, later: 0 };
  for (const t of tasks) {
    const tab = tabOf(t, today);
    if (tab) out[tab] += 1;
  }
  return out;
}

/** « dans 3 j », « aujourd'hui », « 2 j de retard », ou la date courte. */
export function dueLabel(task: PlanTask, today: string): string {
  const delta = toDay(task.due_on) - toDay(today);
  if (task.status === "done") return "Fait";
  if (delta < 0) return `${-delta} j de retard`;
  if (delta === 0) return "Aujourd'hui";
  if (delta === 1) return "Demain";
  if (delta <= 6) return `Dans ${delta} j`;
  const d = new Date(toDay(task.due_on) * DAY);
  return `Avant le ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Avancement d'un objectif chiffré (enrôlement), entre 0 et 1. */
export function progress(task: PlanTask): number {
  if (!task.target) return task.status === "done" ? 1 : 0;
  return Math.max(0, Math.min(1, task.achieved / task.target));
}
