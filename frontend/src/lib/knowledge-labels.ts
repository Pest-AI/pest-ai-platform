/** Libellés et champs de la base de connaissances (utilisables côté serveur et navigateur). */
import type { components } from "@/lib/api/schema";

export const STATUS = {
  draft: { label: "À valider", tone: "warning" },
  validated: { label: "Validé", tone: "success" },
  retired: { label: "Retiré", tone: "neutral" },
} as const satisfies Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" | "neutral" }
>;


export const STATUS_FILTERS = [
  ["", "Statut : tous sauf retirés"],
  ["to_review", "Avec des éléments à valider"],
  ["validated", "Problème validé"],
  ["draft", "Problème à valider"],
  ["retired", "Retiré"],
] as const satisfies readonly (readonly [string, string])[];

export const ISSUE_TYPES: Record<string, string> = {
  fungus: "Champignon",
  bacterium: "Bactérie",
  virus: "Virus",
  insect: "Insecte",
  mite: "Acarien",
  nematode: "Nématode",
  bird: "Oiseau",
  rodent: "Rongeur",
  weed: "Mauvaise herbe",
  parasitic_plant: "Plante parasite",
  deficiency: "Carence nutritive",
  abiotic: "Stress du milieu",
  other: "Autre",
} as const satisfies Record<string, string>;

export type IssueType = keyof typeof ISSUE_TYPES;
export type IssueStatusFilter = Exclude<(typeof STATUS_FILTERS)[number][0], "">

export function isIssueType(value: string): value is components["schemas"]["IssueTypeEnum"]{
  return Object.hasOwn(ISSUE_TYPES, value);
}

export function isIssueStatusFilter(value: string): value is IssueStatusFilter {
  return STATUS_FILTERS.some(([status]) => status === value && status !== "");
}

export const PRESENCE: Record<string, string> = {
  confirmed: "Présent (confirmé)",
  likely: "Probable",
  doubtful: "Douteux, à vérifier",
  absent: "Absent de la zone",
  unknown: "Inconnu",
};

export const IMPORTANCE: Record<string, string> = {
  major: "Majeur",
  moderate: "Modéré",
  minor: "Secondaire",
  unknown: "Inconnu",
};

export const SEVERITY: Record<string, string> = { low: "Faible", medium: "Moyenne", high: "Forte" };

export const URGENCY: Record<string, string> = {
  watch: "Surveiller",
  soon: "Sous quelques jours",
  urgent: "Sous 48 h",
  immediate: "Immédiatement",
};

export const SEASONS_RISK: Record<string, string> = {
  rainy: "Hivernage",
  cold_dry: "Contre-saison froide",
  hot_dry: "Contre-saison chaude",
};

export const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

export type Kind = "issue" | "crop" | "zone" | "protocol";

export type FieldSpec = {
  name: string;
  label: string;
  type: "text" | "textarea" | "select" | "multi" | "months";
  options?: Record<string, string>;
  hint?: string;
  required?: boolean;
  /** Champ modifiable seulement à la création (code, culture, zone). */
  createOnly?: boolean;
  wide?: boolean;
};

/** Champs de chaque formulaire, dans l'ordre d'affichage. */
export const FIELDS: Record<Kind, FieldSpec[]> = {
  issue: [
    { name: "name_fr", label: "Nom courant", type: "text", required: true },
    { name: "scientific_name", label: "Nom scientifique", type: "text" },
    { name: "issue_type", label: "Type", type: "select", options: ISSUE_TYPES, required: true },
    {
      name: "code",
      label: "Code",
      type: "text",
      required: true,
      createOnly: true,
      hint: "Minuscules et tirets, ex. pyriculariose-riz. Ne change plus ensuite : c'est l'identifiant utilisé par l'IA.",
    },
    { name: "name_wo", label: "Nom en wolof", type: "text" },
    { name: "name_ff", label: "Nom en pulaar", type: "text" },
    { name: "description", label: "Description", type: "textarea", wide: true },
    { name: "sources", label: "Sources", type: "textarea", wide: true, hint: "Références, observations de terrain, auteur." },
  ],
  crop: [
    { name: "symptoms_leaves", label: "Feuilles", type: "textarea" },
    { name: "symptoms_stems", label: "Tiges, collet, gaines", type: "textarea" },
    { name: "symptoms_fruits", label: "Fruits, grains, bulbes, panicules", type: "textarea" },
    { name: "symptoms_roots", label: "Racines", type: "textarea" },
    { name: "symptoms_plant", label: "Plante entière, parcelle", type: "textarea", wide: true },
    { name: "distinguishing", label: "Comment le distinguer", type: "textarea", wide: true },
    { name: "sensitive_stages", label: "Stades sensibles", type: "text", wide: true },
    { name: "photo_guidance", label: "Photo à prendre", type: "textarea", wide: true },
  ],
  zone: [
    { name: "presence", label: "Présence dans la zone", type: "select", options: PRESENCE },
    { name: "importance", label: "Importance", type: "select", options: IMPORTANCE },
    { name: "risk_seasons", label: "Saisons à risque", type: "multi", options: SEASONS_RISK, wide: true },
    { name: "risk_months", label: "Mois à risque", type: "months", wide: true },
    { name: "favorable_conditions", label: "Conditions favorables", type: "textarea", wide: true },
    { name: "field_notes", label: "Notes de terrain", type: "textarea", wide: true },
  ],
  protocol: [
    { name: "severity", label: "Gravité", type: "select", options: SEVERITY, required: true },
    { name: "urgency", label: "Urgence", type: "select", options: URGENCY },
    { name: "severity_signs", label: "Signes à ce niveau", type: "textarea", wide: true },
    { name: "stages", label: "Stades concernés", type: "text" },
    { name: "intervention_delay", label: "Délai d'intervention", type: "text" },
    { name: "prevention", label: "Prévention", type: "textarea", wide: true },
    { name: "cultural_control", label: "Mesures culturales", type: "textarea", wide: true },
    { name: "biological_option", label: "Option biologique (prioritaire)", type: "textarea", wide: true },
    {
      name: "chemical_option",
      label: "Option chimique (matière active)",
      type: "textarea",
      wide: true,
      hint: "Le produit commercial sera choisi dans le catalogue homologué.",
    },
    { name: "dose_note", label: "Dose indicative", type: "textarea" },
    { name: "application_method", label: "Mode d'application", type: "textarea" },
    { name: "safety_note", label: "Sécurité", type: "textarea", wide: true, hint: "Délai avant récolte, équipements de protection." },
    { name: "monitoring", label: "Fréquence de suivi", type: "text" },
    { name: "treatment_duration", label: "Durée du traitement", type: "text" },
    { name: "availability_note", label: "Disponibilité locale", type: "textarea", wide: true },
  ],
};
