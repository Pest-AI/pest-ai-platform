/**
 * Lot 25B : « À faire » de l'agronome (maquette validée le 15/12/2026). L'API
 * (`agronomist/todo/`) renvoie les lignes déjà rangées ; ces fonctions les regroupent par
 * niveau et donnent le ton de chaque ligne.
 */
import type { components } from "@/lib/api/schema";

export type TodoItem = components["schemas"]["TodoItem"];
export type TodoLevel = TodoItem["level"];

export const LEVELS: { level: TodoLevel; title: string; empty: string }[] = [
  { level: "urgent", title: "Urgent", empty: "Rien d'urgent pour le moment." },
  {
    level: "week",
    title: "Cette semaine",
    empty: "Rien de prévu cette semaine.",
  },
  {
    level: "later",
    title: "Quand vous pouvez",
    empty: "Aucune fiche à valider.",
  },
];

export function byLevel(items: TodoItem[]): Record<TodoLevel, TodoItem[]> {
  const out: Record<TodoLevel, TodoItem[]> = {
    urgent: [],
    week: [],
    later: [],
  };
  for (const item of items) out[item.level].push(item);
  return out;
}

/** Fond de la ligne : rouge pour la gravité forte et les demandes remontées aux principaux
 * (lot 26D), or pour la campagne à préparer. */
export function rowTone(item: TodoItem): "danger" | "warning" | "plain" {
  if (item.kind === "urgent_diagnostics" || item.kind === "escalated")
    return "danger";
  if (item.kind === "prepare_campaign") return "warning";
  return "plain";
}

/** Bouton plein (urgent) ou simple lien (le reste). */
export function isStrong(item: TodoItem): boolean {
  return item.level === "urgent";
}

/** « 9 choses à faire, rangées par urgence. Le plus pressé en premier. » */
export function todoHeadline(items: TodoItem[]): string {
  const n = items.length;
  if (n === 0) return "Rien à faire pour le moment : tout est à jour.";
  return `${n} ${n > 1 ? "choses" : "chose"} à faire, rangées par urgence. Le plus pressé en premier.`;
}
