/**
 * Itinéraires techniques (lot 3) : libellés et petits calculs communs aux pages Web OS.
 * Les dates et les états viennent de l'API ; ici on ne fait que les présenter.
 */

export type StepState =
  "done" | "skipped" | "late" | "now" | "upcoming" | "undated";
export type Tone = "success" | "warning" | "danger" | "neutral";

export const STEP_STATE: Record<StepState, { label: string; tone: Tone }> = {
  done: { label: "Fait", tone: "success" },
  skipped: { label: "Pas fait", tone: "neutral" },
  late: { label: "En retard", tone: "danger" },
  now: { label: "À faire", tone: "warning" },
  upcoming: { label: "À venir", tone: "neutral" },
  undated: { label: "Sans date", tone: "neutral" },
};

export const ITINERARY_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Brouillon", tone: "warning" },
  validated: { label: "Validé", tone: "success" },
  retired: { label: "Retiré", tone: "neutral" },
};

/** « 10 jours avant le semis », « jour du repiquage », « 21 jours après le semis ». */
export function offsetLabel(offset: number, anchor: string): string {
  const ref = anchor === "transplanting" ? "le repiquage" : "le semis";
  if (offset === 0)
    return anchor === "transplanting" ? "Jour du repiquage" : "Jour du semis";
  const n = Math.abs(offset);
  const days = `${n} jour${n > 1 ? "s" : ""}`;
  return offset < 0 ? `${days} avant ${ref}` : `${days} après ${ref}`;
}

/** Écart d'une étape faite : « fait à temps », « 9 jours en retard », « 3 jours en avance ». */
export function gapLabel(gap: number | null | undefined): string {
  if (gap === null || gap === undefined || gap === 0) return "à temps";
  const n = Math.abs(gap);
  return `${n} jour${n > 1 ? "s" : ""} ${gap > 0 ? "en retard" : "en avance"}`;
}

/** Retard d'une étape non faite : « depuis 9 jours ». */
export function lateLabel(gap: number | null | undefined): string {
  if (!gap) return "en retard";
  return `${gap} jour${gap > 1 ? "s" : ""} de retard`;
}

/** Avancement : étapes faites ou écartées sur le total (pourcentage arrondi). */
export function progress(counts: {
  total: number;
  done: number;
  skipped: number;
}): number {
  if (!counts.total) return 0;
  return Math.round(((counts.done + counts.skipped) / counts.total) * 100);
}

export type EditableStep = {
  key: string;
  title: string;
  instructions: string;
  kind: string;
  anchor: string;
  day_offset: number;
  window_days: number;
  is_key: boolean;
  /** Étape à surveiller : le producteur peut demander un diagnostic photo autour d'elle. */
  watch: boolean;
  inputs: string;
};

/** Étapes rangées dans l'ordre du calendrier (même référence d'abord : semis, puis repiquage). */
export function sortSteps<T extends { day_offset: number; anchor: string }>(
  steps: T[],
): T[] {
  return [...steps].sort(
    (a, b) =>
      (a.anchor === "transplanting" ? 1 : 0) -
        (b.anchor === "transplanting" ? 1 : 0) || a.day_offset - b.day_offset,
  );
}

/** Contrôles de l'éditeur avant envoi (l'API revérifie tout). */
export function stepErrors(steps: EditableStep[]): string[] {
  const errors: string[] = [];
  steps.forEach((s, i) => {
    const n = i + 1;
    if (!s.title.trim()) errors.push(`Étape ${n} : titre obligatoire.`);
    if (
      !Number.isInteger(s.day_offset) ||
      s.day_offset < -120 ||
      s.day_offset > 365
    )
      errors.push(`Étape ${n} : jours entre -120 et 365.`);
    if (
      !Number.isInteger(s.window_days) ||
      s.window_days < 0 ||
      s.window_days > 60
    )
      errors.push(`Étape ${n} : tolérance entre 0 et 60 jours.`);
    if (s.kind === "phytosanitary" && s.inputs.trim())
      errors.push(
        `Étape ${n} : pas de produit phytosanitaire dans un itinéraire (il vient de la décision de l'agronome).`,
      );
  });
  return errors;
}
