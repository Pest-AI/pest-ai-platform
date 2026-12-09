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
 * Travaux de la semaine : en retard, à faire maintenant, prévus dans les 7 jours, et ceux faits
 * cette semaine (cochés). Puis les suivants, « Plus tard ».
 */
export function weekTasks(pack: Pack, local: LocalCheck[], today: string): { week: Task[]; later: Task[]; done: number; total: number } {
  const t = toDay(today);
  const week: Task[] = [];
  const later: Task[] = [];
  for (const c of pack.cycles) {
    const view = cycleView(pack, c.id, local, today);
    if (!view) continue;
    for (const step of view.steps) {
      const due = step.due ? toDay(step.due) : null;
      const doneRecently = step.state === "done" && !step.fromCycle && step.doneOn != null && t - toDay(step.doneOn) <= 7;
      const soon = step.state === "upcoming" && due != null && due - t <= 7;
      if (step.state === "late" || step.state === "now" || soon || doneRecently) {
        week.push({ view, step, when: doneRecently ? doneLabel(step.doneOn, today) : whenLabel(step.due, today, step.state), done: step.state === "done" });
      } else if (step.state === "upcoming" && due != null) {
        later.push({ view, step, when: shortDay(step.due), done: false });
      }
    }
  }
  const rank = (x: Task) => (x.done ? 3 : x.step.state === "late" ? 0 : x.step.state === "now" ? 1 : 2);
  week.sort((a, b) => rank(a) - rank(b) || (a.step.due ?? "").localeCompare(b.step.due ?? ""));
  later.sort((a, b) => (a.step.due ?? "").localeCompare(b.step.due ?? ""));
  const done = week.filter((x) => x.done).length;
  return { week, later: later.slice(0, 4), done, total: week.length };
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
