/**
 * Itinéraires techniques sur le téléphone (lot 3).
 *
 * Le « paquet » (`/api/v1/itineraries/field-pack/`) est téléchargé avec du réseau : itinéraires
 * suivis et cycles en cours de l'espace, avec la date prévue de chaque étape et sa dernière
 * saisie. Sans réseau, l'app calcule l'état du jour (même règle que le serveur) et ajoute les
 * étapes cochées pas encore envoyées (file d'envoi, `itinerary_check`).
 */
import type { components } from "./schema";

export type Pack = components["schemas"]["FieldPack"];
export type PackCycle = Pack["cycles"][number];
export type PackStep = Pack["itineraries"][number]["steps"][number];
export type StepState =
  "done" | "skipped" | "late" | "now" | "upcoming" | "undated";

/** Saisie pas encore prise en compte par le paquet (en attente d'envoi, ou envoyée depuis). */
export type LocalCheck = {
  cycle: string;
  step: string;
  status: "done" | "skipped" | "undone";
  done_on: string | null;
  /** Observation laissée à la validation (lot 19C). */
  note?: string;
  /** État de la culture et signes vus à la fermeture (2027). */
  condition?: string;
  signs?: string[];
  at: string;
};

export type StepView = PackStep & {
  due: string | null;
  estimated: boolean;
  state: StepState;
  gap: number | null;
  doneOn: string | null;
  local: boolean;
  /** Fait d'après une date du cycle (semis, repiquage, récolte) : rien à annuler ici. */
  fromCycle: boolean;
  /** Observation de l'agent à la validation, ou vide (lot 19C). */
  note: string;
  /** État de la culture (good, average, poor) et signes vus à la fermeture (2027). */
  condition: string;
  signs: string[];
};

export type CycleView = {
  cycle: PackCycle;
  /** Stade attendu et retards de semis ou de récolte (calendrier cultural, lot 4). */
  stage: string;
  delays: string[];
  name: string;
  version: number;
  validated: boolean;
  steps: StepView[];
  counts: {
    total: number;
    done: number;
    skipped: number;
    late: number;
    keyLate: number;
    now: number;
  };
};

const DAY = 86_400_000;
const toDay = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;

export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Même règle que le serveur (apps/itineraries/services.step_state). */
export function stepState(
  due: string | null,
  window: number,
  status: string,
  doneOn: string | null,
  today: string,
): { state: StepState; gap: number | null } {
  if (status === "done") {
    if (!due || !doneOn) return { state: "done", gap: null };
    const delta = toDay(doneOn) - toDay(due);
    return { state: "done", gap: Math.abs(delta) <= window ? 0 : delta };
  }
  if (status === "skipped") return { state: "skipped", gap: null };
  if (!due) return { state: "undated", gap: null };
  const d = toDay(due);
  const t = toDay(today);
  if (t > d + window) return { state: "late", gap: t - d };
  if (t >= d - window) return { state: "now", gap: null };
  return { state: "upcoming", gap: null };
}

export function cycleView(
  pack: Pack,
  cycleId: string,
  local: LocalCheck[],
  today: string,
): CycleView | null {
  const cycle = pack.cycles.find((c) => c.id === cycleId);
  if (!cycle) return null;
  const itinerary = pack.itineraries.find((i) => i.id === cycle.itinerary);
  const extra = { stage: cycle.stage ?? "", delays: cycle.delays ?? [] };
  if (!itinerary)
    return {
      cycle,
      ...extra,
      name: "",
      version: 0,
      validated: false,
      steps: [],
      counts: empty(),
    };
  const byStep = new Map(itinerary.steps.map((s) => [s.id, s]));
  const mine = local
    .filter((l) => l.cycle === cycleId)
    .sort((a, b) => a.at.localeCompare(b.at));
  const steps: StepView[] = [];
  for (const planned of cycle.steps) {
    const step = byStep.get(planned.step);
    if (!step) continue;
    let status = planned.status;
    let doneOn = planned.done_on ?? null;
    let isLocal = false;
    let fromCycle = planned.from_cycle;
    let note = planned.note ?? "";
    let condition = planned.condition ?? "";
    let signs = planned.signs ?? [];
    for (const l of mine.filter((m) => m.step === step.id)) {
      status = l.status === "undone" ? "" : l.status;
      doneOn = l.status === "done" ? l.done_on : null;
      note = l.status === "undone" ? "" : (l.note ?? "");
      condition = l.status === "undone" ? "" : (l.condition ?? "");
      signs = l.status === "undone" ? [] : (l.signs ?? []);
      isLocal = true;
      fromCycle = false;
    }
    const { state, gap } = stepState(
      planned.due ?? null,
      step.window_days,
      status,
      doneOn,
      today,
    );
    steps.push({
      ...step,
      due: planned.due ?? null,
      estimated: planned.estimated,
      state,
      gap,
      doneOn,
      local: isLocal,
      fromCycle,
      note,
      condition,
      signs,
    });
  }
  const counts = empty();
  for (const s of steps) {
    counts.total += 1;
    if (s.state === "done") counts.done += 1;
    if (s.state === "skipped") counts.skipped += 1;
    if (s.state === "now") counts.now += 1;
    if (s.state === "late") {
      counts.late += 1;
      if (s.is_key) counts.keyLate += 1;
    }
  }
  return {
    cycle,
    ...extra,
    name: itinerary.name,
    version: itinerary.version,
    validated: itinerary.validated,
    steps,
    counts,
  };
}

function empty() {
  return { total: 0, done: 0, skipped: 0, late: 0, keyLate: 0, now: 0 };
}

export type TodoItem = {
  cycle: PackCycle;
  late: number;
  now: number;
  next: StepView | null;
  /** Retards de semis ou de récolte (calendrier cultural). */
  delays: string[];
};

/** Cycles en retard (semis, récolte, étapes) ou avec une étape à faire maintenant. */
export function todo(
  pack: Pack,
  local: LocalCheck[],
  today: string,
): TodoItem[] {
  const out: TodoItem[] = [];
  for (const c of pack.cycles) {
    const v = cycleView(pack, c.id, local, today);
    const delays = (c.delays ?? []).filter((d) => !d.startsWith("Étape clé"));
    if (!v || (!v.counts.late && !v.counts.now && !delays.length)) continue;
    const next =
      v.steps.find((s) => s.state === "late") ??
      v.steps.find((s) => s.state === "now") ??
      null;
    out.push({
      cycle: c,
      late: v.counts.late,
      now: v.counts.now,
      next,
      delays,
    });
  }
  return out.sort(
    (a, b) =>
      b.delays.length - a.delays.length ||
      b.late - a.late ||
      b.now - a.now ||
      a.cycle.parcel.agroid.localeCompare(b.cycle.parcel.agroid),
  );
}

export function cyclesOfParcel(pack: Pack, parcel: string): PackCycle[] {
  return pack.cycles.filter((c) => c.parcel.id === parcel);
}

export function cyclesOfAgroid(pack: Pack, agroid: string): PackCycle[] {
  const code = agroid.trim().toUpperCase();
  return pack.cycles.filter((c) => c.parcel.agroid === code);
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`;

export function stateLabel(s: Pick<StepView, "state" | "gap">): string {
  switch (s.state) {
    case "done":
      return s.gap
        ? `Fait, ${plural(Math.abs(s.gap), "jour")} ${s.gap > 0 ? "en retard" : "en avance"}`
        : "Fait";
    case "skipped":
      return "Pas fait";
    case "late":
      return s.gap ? `En retard de ${plural(s.gap, "jour")}` : "En retard";
    case "now":
      return "À faire maintenant";
    case "upcoming":
      return "À venir";
    default:
      return "Sans date";
  }
}

export function shortDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y?.slice(2)}`;
}

/** Tonnes avec une décimale au-delà d'une tonne, sinon kilos (même règle que le Web OS). */
export function formatTonnes(kg: number): string {
  if (Math.abs(kg) >= 1000)
    return `${(kg / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} t`;
  return `${Math.round(kg).toLocaleString("fr-FR")} kg`;
}

/** Production attendue du cycle (lot 6), ou null si rien n'est estimé ni récolté. */
export function harvestLine(
  h: PackCycle["harvest"] | undefined,
): string | null {
  if (!h || h.expected_kg === null || h.expected_kg === undefined) return null;
  if (h.state_label === "Récolté")
    return `Récolté : ${formatTonnes(h.expected_kg)}`;
  const parts = [`Production attendue : ${formatTonnes(h.expected_kg)}`];
  if (h.harvested_kg)
    parts.push(`dont ${formatTonnes(h.harvested_kg)} récoltés`);
  else if (h.low_kg !== null && h.high_kg !== null && h.low_kg !== h.high_kg)
    parts.push(`entre ${formatTonnes(h.low_kg)} et ${formatTonnes(h.high_kg)}`);
  return parts.join(", ");
}

// ── Étape par étape (2027) ──────────────────────────────────────────────

export const CONDITIONS = [
  ["good", "Bon"],
  ["average", "Moyen"],
  ["poor", "Mauvais"],
] as const;

/** Mêmes codes que le serveur (`STEP_SIGNS`). */
export const STEP_SIGNS = [
  ["pests", "Ravageurs"],
  ["disease", "Maladie"],
  ["weeds", "Mauvaises herbes"],
  ["dry", "Manque d'eau"],
  ["flood", "Excès d'eau"],
  ["birds", "Oiseaux"],
] as const;

export const conditionLabel = (c: string) => CONDITIONS.find(([k]) => k === c)?.[1] ?? "";
export const signLabel = (c: string) => STEP_SIGNS.find(([k]) => k === c)?.[1] ?? c;

const closedState = (s: StepView) => s.state === "done" || s.state === "skipped";

/** Étape en cours : la première, dans l'ordre de l'itinéraire, qui n'est pas fermée. */
export function currentStep(v: CycleView): { step: StepView; index: number } | null {
  const index = v.steps.findIndex((s) => !closedState(s));
  const step = index >= 0 ? v.steps[index] : undefined;
  return step ? { step, index } : null;
}

/** Seule la dernière étape fermée par l'agent (pas une date du cycle) peut être rouverte. */
export function undoable(v: CycleView): StepView | null {
  const cur = currentStep(v);
  const before = cur ? v.steps.slice(0, cur.index) : v.steps;
  const last = before[before.length - 1];
  return last && closedState(last) && !last.fromCycle ? last : null;
}

export type Result = "done" | "different" | "skipped";

/** Ce qui manque pour fermer l'étape (null : prêt). */
export function closeProblem(result: Result, condition: string, note: string): string | null {
  if (!condition) return "Indiquez l'état de la culture.";
  if (result === "different" && note.trim().length < 3) return "Écrivez ce qui a été fait autrement.";
  if (result === "skipped" && note.trim().length < 3) return "Dites pourquoi l'étape n'a pas été faite.";
  return null;
}

export type Bucket = "late" | "week" | "next" | "later" | "undated";

export const BUCKETS: [Bucket, string][] = [
  ["late", "En retard"],
  ["week", "Cette semaine"],
  ["next", "Semaine prochaine"],
  ["later", "Plus tard"],
  ["undated", "Sans date"],
];

export type Planned = { cycle: PackCycle; step: StepView; index: number; total: number; bucket: Bucket };

/** Programme de l'agent : pour chaque cycle, l'étape en cours, rangée par date. */
export function schedule(pack: Pack, local: LocalCheck[], today: string): Planned[] {
  const t = toDay(today);
  const out: Planned[] = [];
  for (const c of pack.cycles) {
    const v = cycleView(pack, c.id, local, today);
    const cur = v && v.name ? currentStep(v) : null;
    if (!v || !cur) continue;
    const s = cur.step;
    let bucket: Bucket = "undated";
    if (s.state === "late") bucket = "late";
    else if (s.due) {
      const d = toDay(s.due);
      bucket = s.state === "now" || d <= t + 7 ? "week" : d <= t + 14 ? "next" : "later";
    }
    out.push({ cycle: c, step: s, index: cur.index, total: v.steps.length, bucket });
  }
  const rank = (b: Bucket) => BUCKETS.findIndex(([k]) => k === b);
  return out.sort(
    (a, b) => rank(a.bucket) - rank(b.bucket) || (a.step.due ?? "9").localeCompare(b.step.due ?? "9") || a.cycle.parcel.agroid.localeCompare(b.cycle.parcel.agroid),
  );
}
