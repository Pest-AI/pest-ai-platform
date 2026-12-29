/**
 * Programme de l'équipe agronomique (lot 30) : libellés, couleurs par culture et calcul du
 * calendrier (mois, semaine, jour). Les dates sont des jours « AAAA-MM-JJ », sans heure : on
 * ne passe jamais par le fuseau du navigateur.
 */
import type { components } from "@/lib/api/schema";

export type Task = components["schemas"]["Task"];
export type TaskKind = components["schemas"]["TaskKindEnum"];
export type TaskStatus = components["schemas"]["TaskStatusEnum"];

export const KIND_LABELS: Record<string, string> = {
  varieties: "Variétés",
  knowledge: "Fiches maladies et ravageurs",
  products: "Produits homologués",
  soil: "Sol : seuils et doses",
  itinerary: "Itinéraire technique",
  calendar: "Calendrier cultural",
  yield: "Rendement de référence",
  reference_campaign: "Campagne type",
  review: "Relecture",
  diagnostics: "Diagnostics",
  operations: "Opérations terrain",
  other: "Autre",
};

export const STATUS_LABELS: Record<string, string> = {
  todo: "À faire",
  in_progress: "En cours",
  done: "Terminée",
  cancelled: "Annulée",
};

/** Une couleur par culture, reprise dans le calendrier et les listes. */
export const CROP_COLORS: Record<string, { bar: string; dot: string; soft: string }> = {
  rice: { bar: "bg-forest text-white", dot: "bg-forest", soft: "bg-brand-50 text-forest" },
  maize: { bar: "bg-gold text-deep", dot: "bg-gold", soft: "bg-warning-bg text-[#8a5a00]" },
  chili: { bar: "bg-danger text-white", dot: "bg-danger", soft: "bg-danger-bg text-danger" },
  onion: { bar: "bg-[#7c4d8b] text-white", dot: "bg-[#7c4d8b]", soft: "bg-[#f1e8f4] text-[#5d3768]" },
  tomato: { bar: "bg-[#d4622a] text-white", dot: "bg-[#d4622a]", soft: "bg-[#fbe9df] text-[#9a3f14]" },
};
const NO_CROP = { bar: "bg-night text-white", dot: "bg-night", soft: "bg-subtle text-ink" };

export function cropColor(code?: string | null) {
  return (code && CROP_COLORS[code]) || NO_CROP;
}

// ── Dates (jours sans heure) ─────────────────────────────────────────────

/** « 2027-01-02 » → nombre de jours depuis le 1er janvier 1970 (UTC). */
function toDays(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

function fromDays(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return fromDays(toDays(day) + n);
}

export function diffDays(a: string, b: string): number {
  return toDays(a) - toDays(b);
}

/** Lundi de la semaine du jour donné. */
export function weekStart(day: string): string {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // lundi = 0
  return addDays(day, -weekday);
}

export function isValidDay(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));
}

/** Les 6 semaines (42 jours) affichées pour le mois du jour donné, du lundi au dimanche. */
export function monthGrid(day: string): string[] {
  const first = `${day.slice(0, 7)}-01`;
  const start = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function monthLabel(day: string): string {
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

export function dayLabel(day: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

/** Mois précédent ou suivant (1er du mois). */
export function shiftMonth(day: string, delta: number): string {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
}

/** La tâche occupe-t-elle ce jour ? */
export function covers(task: Pick<Task, "start_on" | "due_on">, day: string): boolean {
  return task.start_on <= day && day <= task.due_on;
}

export function isOpen(task: Pick<Task, "status">): boolean {
  return task.status === "todo" || task.status === "in_progress";
}

export function isLate(task: Pick<Task, "status" | "due_on">, today: string): boolean {
  return isOpen(task) && task.due_on < today;
}

/** Ce qui compte aujourd'hui : en retard, à rendre aujourd'hui, en cours, à commencer. */
export function todayBuckets(tasks: Task[], today: string) {
  const open = tasks.filter(isOpen);
  return {
    late: open.filter((t) => t.due_on < today),
    dueToday: open.filter((t) => t.due_on === today),
    ongoing: open.filter((t) => t.start_on <= today && t.due_on > today),
    upcoming: open
      .filter((t) => t.start_on > today)
      .sort((a, b) => a.start_on.localeCompare(b.start_on))
      .slice(0, 5),
  };
}

/** Pourcentage de charge terminée. */
export function progress(planned: string | number, done: string | number): number {
  const p = Number(planned);
  return p > 0 ? Math.round((Number(done) / p) * 100) : 0;
}

/** « 2.0 » → « 2 j », « 1.5 » → « 1,5 j ». */
export function formatDays(value: string | number): string {
  const n = Number(value);
  return `${Number.isInteger(n) ? n : n.toFixed(1).replace(".", ",")} j`;
}

/**
 * Barres d'une semaine (lundi → dimanche) : chaque tâche devient un segment avec sa colonne
 * de départ et sa longueur, rangé sur la première ligne libre.
 */
export function weekLanes(tasks: Task[], monday: string) {
  const sunday = addDays(monday, 6);
  const visible = tasks
    .filter((t) => t.start_on <= sunday && t.due_on >= monday)
    .sort((a, b) => a.start_on.localeCompare(b.start_on) || b.due_on.localeCompare(a.due_on));
  const lanes: { task: Task; col: number; span: number; lane: number }[] = [];
  const ends: number[] = [];
  for (const task of visible) {
    const col = Math.max(0, diffDays(task.start_on, monday));
    const last = Math.min(6, diffDays(task.due_on, monday));
    let lane = ends.findIndex((end) => end < col);
    if (lane === -1) {
      lane = ends.length;
      ends.push(last);
    } else ends[lane] = last;
    lanes.push({ task, col, span: last - col + 1, lane });
  }
  return { lanes, count: ends.length };
}
