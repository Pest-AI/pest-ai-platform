/**
 * « Mes champs » et « Mes travaux » du producteur (lot 20B) : règles sans écran, testées à part.
 * Les données viennent du paquet des itinéraires (gardé sur le téléphone, lisible sans réseau).
 */
import { type CycleView, type PackCycle, type StepView, cycleView, type LocalCheck, type Pack } from "./itinerary";

const DAY = 86_400_000;
const toDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

/** Durée du cycle en jours (semis → fin de la récolte attendue), ou null. */
export function cycleLength(c: Pick<PackCycle, "sowing" | "harvest_to" | "stages">): number | null {
  if (c.sowing && c.harvest_to) return Math.max(1, toDay(c.harvest_to) - toDay(c.sowing));
  const last = c.stages[c.stages.length - 1];
  return last ? Math.max(1, last.end_day) : null;
}

/** Part du cycle écoulée (0 à 1) pour l'anneau. */
export function ringProgress(c: Pick<PackCycle, "day" | "sowing" | "harvest_to" | "stages">): number {
  const total = cycleLength(c);
  if (c.day == null || c.day <= 0 || !total) return 0;
  return Math.min(1, c.day / total);
}

export type TrackStage = { name: string; state: "done" | "now" | "next" };

/** Stades du calendrier, puis la récolte : faits, en cours, à venir. */
export function stageTrack(c: Pick<PackCycle, "day" | "stages" | "status">): TrackStage[] {
  const day = c.day;
  const out: TrackStage[] = c.stages.map((s) => ({
    name: s.name,
    state: day == null || day < 0 ? "next" : day > s.end_day ? "done" : day >= s.start_day ? "now" : "next",
  }));
  const harvested = c.status === "harvested";
  const allDone = out.length > 0 && out.every((s) => s.state === "done");
  out.push({ name: "Récolte", state: harvested ? "done" : allDone ? "now" : "next" });
  return out;
}

/** Premier mot d'un stade (« Croissance des feuilles » → « Croissance ») : la frise reste lisible. */
export function shortStage(name: string): string {
  return name.split(/[\s,]+/)[0] ?? name;
}

/** « 25 févr. » */
export function shortDay(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** Moment d'une étape, en mots simples. */
export function whenLabel(due: string | null, today: string, state?: string): string {
  if (!due) return "Sans date";
  const gap = toDay(due) - toDay(today);
  if (state === "late" || gap < -1) return gap < 0 ? `En retard de ${-gap} j` : "En retard";
  if (gap === 0) return "Aujourd'hui";
  if (gap === -1) return "Hier";
  if (gap === 1) return "Demain";
  if (gap > 1 && gap < 7) return WEEKDAYS[new Date(`${due}T12:00:00`).getDay()] ?? shortDay(due);
  return shortDay(due);
}

/** « Fait aujourd'hui », « Fait hier », « Fait le 6 déc. ». */
export function doneLabel(doneOn: string | null, today: string): string {
  if (!doneOn) return "Fait";
  const gap = toDay(today) - toDay(doneOn);
  return gap <= 0 ? "Fait aujourd'hui" : gap === 1 ? "Fait hier" : `Fait le ${shortDay(doneOn)}`;
}

export type Task = { view: CycleView; step: StepView; when: string; done: boolean };

/**
 * Lot 20I : pour chaque champ, l'étape en cours seulement (la plus en retard, sinon celle du
 * moment, sinon la prochaine prévue), et les étapes faites cette semaine (cochées). Les étapes
 * suivantes ne s'affichent qu'une fois la précédente faite. `later` reste vide.
 */
export function weekTasks(pack: Pack, local: LocalCheck[], today: string): { week: Task[]; later: Task[]; done: number; total: number } {
  const t = toDay(today);
  const week: Task[] = [];
  const rank = (st: string) => (st === "late" ? 0 : st === "now" ? 1 : 2);
  for (const c of pack.cycles) {
    const view = cycleView(pack, c.id, local, today);
    if (!view) continue;
    const pending = view.steps
      .filter((s) => s.state === "late" || s.state === "now" || (s.state === "upcoming" && s.due != null))
      .sort((x, y) => rank(x.state) - rank(y.state) || (x.due ?? "").localeCompare(y.due ?? ""));
    const current = pending[0];
    if (current) week.push({ view, step: current, when: whenLabel(current.due, today, current.state), done: false });
    for (const step of view.steps) {
      const doneRecently = step.state === "done" && !step.fromCycle && step.doneOn != null && t - toDay(step.doneOn) <= 7;
      if (doneRecently) week.push({ view, step, when: doneLabel(step.doneOn, today), done: true });
    }
  }
  const order = (x: Task) => (x.done ? 3 : rank(x.step.state));
  week.sort((a, b) => order(a) - order(b) || (a.step.due ?? "").localeCompare(b.step.due ?? ""));
  const done = week.filter((x) => x.done).length;
  return { week, later: [], done, total: week.length };
}

/** Onglet d'un cycle : « Casier 12 », sinon le nom du champ, sinon la culture. */
export function cycleTab(c: Pick<PackCycle, "unit" | "parcel" | "crop">): string {
  return c.unit || c.parcel.local_name || c.crop;
}

/** Déclaration d'une étape faite sur un champ de coopérative (lot 20E). */
export type Declared = "pending" | "rejected" | "";

/**
 * État de la déclaration du producteur pour une étape d'un champ suivi par sa coopérative :
 * en attente d'envoi sur le téléphone ou à confirmer par l'agent (« pending »), refusée
 * (« rejected », avec la raison de l'agent), ou rien.
 */
export function stepDeclared(pack: Pack, cycleId: string, stepId: string, queued: Set<string>): { state: Declared; note: string } {
  if (queued.has(`${cycleId}:${stepId}`)) return { state: "pending", note: "" };
  const c = pack.cycles.find((x) => x.id === cycleId);
  const s = c?.steps.find((x) => x.step === stepId);
  const state = (s?.declared ?? "") as Declared;
  return { state: state === "pending" || state === "rejected" ? state : "", note: s?.declared_note ?? "" };
}
