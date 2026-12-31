/**
 * Fiche de visite en 3 étapes (app agent V2, lot 2) : ce que l'agent touche sur l'écran, traduit
 * dans le format de visite qu'attend l'API (inchangé depuis J21).
 *
 * 1. État de la culture : état général, stade, photos de la parcelle.
 * 2. Problèmes constatés : grandes tuiles (codes de symptômes du référentiel), gravité, part
 *    touchée, photos du problème, conseil donné.
 * 3. Récapitulatif, puis envoi (hors ligne si besoin).
 *
 * Les problèmes forment une seule observation, du type « santé des plantes » dès qu'un ravageur ou
 * une maladie est en cause, sinon « état de la culture ». « Aucun » : pas d'observation.
 */
import type { LocalFile } from "./photos";

export type ProblemTone = "water" | "danger" | "warning" | "leaf" | "neutral";

/** Tuiles de l'étape 2 : un symptôme du référentiel chacune (`SYMPTOMS` côté serveur). */
export const PROBLEMS: { key: string; label: string; symptom: string; tone: ProblemTone; pest: boolean }[] = [
  { key: "drought_stress", label: "Manque d'eau", symptom: "drought_stress", tone: "water", pest: false },
  { key: "leaf_spots", label: "Maladie", symptom: "leaf_spots", tone: "danger", pest: true },
  { key: "insects_seen", label: "Insectes", symptom: "insects_seen", tone: "warning", pest: true },
  { key: "larvae_seen", label: "Chenilles", symptom: "larvae_seen", tone: "warning", pest: true },
  { key: "weeds", label: "Herbes", symptom: "weeds", tone: "leaf", pest: false },
  { key: "birds_animals", label: "Oiseaux", symptom: "birds_animals", tone: "neutral", pest: false },
  { key: "yellowing", label: "Feuilles jaunes", symptom: "yellowing", tone: "warning", pest: false },
  { key: "waterlogging", label: "Trop d'eau", symptom: "waterlogging", tone: "water", pest: false },
];

/** Symptômes qui désignent un ravageur ou une maladie (observation « santé des plantes »). */
const PEST_SYMPTOMS = new Set(["leaf_spots", "insects_seen", "larvae_seen", "holes", "curling", "rot", "mold", "fruit_damage", "wilting"]);

/** Conseils fréquents, ajoutés au texte d'un toucher (l'agent peut ensuite corriger). */
export const ADVICE = ["Irriguer", "Désherber", "Traitement conseillé", "Apport d'engrais", "Revenir dans une semaine"] as const;

export type VisitDraft = {
  /** Étape affichée : 0, 1 ou 2. */
  step: number;
  cycle: string;
  unit: string;
  condition: string;
  stage: string;
  photos: LocalFile[];
  /** Codes de symptômes ; ["none"] pour « Aucun problème ». */
  problems: string[];
  severity: string;
  affected_share: string;
  problemPhotos: LocalFile[];
  advice: string;
  /** Identifiant de l'observation (stable, pour rattacher ses photos). */
  obsId: string;
};

export const NONE = "none";

export const emptyDraft = (obsId: string): VisitDraft => ({
  step: 0,
  cycle: "",
  unit: "",
  condition: "",
  stage: "",
  photos: [],
  problems: [],
  severity: "",
  affected_share: "",
  problemPhotos: [],
  advice: "",
  obsId,
});

/** Touche une tuile : « Aucun » efface les autres, et inversement. */
export function toggleProblem(current: string[], code: string): string[] {
  if (code === NONE) return current.includes(NONE) ? [] : [NONE];
  const rest = current.filter((c) => c !== NONE);
  return rest.includes(code) ? rest.filter((c) => c !== code) : [...rest, code];
}

/** Ajoute un conseil fréquent au texte, sans le doubler. */
export function addAdvice(text: string, advice: string): string {
  const t = text.trim();
  if (t.toLowerCase().includes(advice.toLowerCase())) return t;
  return t ? `${t.replace(/[.;,]\s*$/, "")}. ${advice}` : advice;
}

export const realProblems = (d: Pick<VisitDraft, "problems">) => d.problems.filter((c) => c !== NONE);

/** Ce qui manque pour passer à l'étape suivante (null : rien). */
export function missing(d: VisitDraft, step: number): string | null {
  if (step === 0 && !d.condition) return "Choisissez l'état de la culture.";
  if (step === 1 && !d.problems.length) return "Choisissez au moins un problème, ou « Aucun ».";
  return null;
}

/** Observations de la visite, au format de l'API. */
export function observationsOf(d: VisitDraft) {
  const symptoms = realProblems(d);
  if (!symptoms.length) return [];
  return [
    {
      id: d.obsId,
      observation_type: symptoms.some((s) => PEST_SYMPTOMS.has(s)) ? "plant_health" : "crop_status",
      observed_stage: d.stage,
      severity: d.severity,
      symptoms,
      affected_share: d.affected_share,
      description: "",
    },
  ];
}

/** Brouillon d'une visite commencée avec l'ancienne fiche (4 étapes) : repris au mieux. */
export function fromLegacy(saved: Record<string, unknown>, obsId: string): VisitDraft {
  if (Array.isArray(saved.problems)) return { ...emptyDraft(obsId), ...(saved as Partial<VisitDraft>), step: Math.min(Number(saved.step) || 0, 2) };
  const obs = (Array.isArray(saved.observations) ? saved.observations : []) as {
    id?: string;
    symptoms?: string[];
    severity?: string;
    affected_share?: string;
    photos?: LocalFile[];
    description?: string;
  }[];
  const first = obs[0];
  const notes = String(saved.notes ?? "");
  return {
    ...emptyDraft(first?.id || obsId),
    cycle: String(saved.cycle ?? ""),
    unit: String(saved.unit ?? ""),
    condition: String(saved.condition ?? ""),
    stage: String(saved.stage ?? ""),
    photos: (saved.photos as LocalFile[]) ?? [],
    problems: first ? [...new Set(obs.flatMap((o) => o.symptoms ?? []))] : [],
    severity: first?.severity ?? "",
    affected_share: first?.affected_share ?? "",
    problemPhotos: obs.flatMap((o) => o.photos ?? []),
    advice: [notes, ...obs.map((o) => o.description ?? "")].filter((x) => x.trim()).join(". "),
  };
}
