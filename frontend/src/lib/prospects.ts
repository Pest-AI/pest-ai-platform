/**
 * Répertoire des coopératives (lot 29) : libellés, couleurs des étapes et filtres de la console.
 * Les fiches viennent du registre de la DRDR ; elles ne sont visibles que par l'équipe PEST AI.
 */
import type { components } from "@/lib/api/schema";

export type Prospect = components["schemas"]["ProspectList"];
export type ProspectDetail = components["schemas"]["ProspectDetail"];
export type StageKey = components["schemas"]["ProspectStageEnum"];
export type SectorKey = components["schemas"]["ProspectSectorEnum"];

export type StageInfo = {
  key: StageKey;
  label: string;
  /** Phrase courte qui dit ce que l'étape veut dire pour l'équipe. */
  hint: string;
  /** Classes Tailwind : pastille, colonne Kanban, barre de progression. */
  dot: string;
  soft: string;
  bar: string;
};

export const STAGES: StageInfo[] = [
  {
    key: "to_contact",
    label: "À contacter",
    hint: "Personne ne l'a encore appelée.",
    dot: "bg-line-strong",
    soft: "bg-subtle text-ink",
    bar: "bg-line-strong",
  },
  {
    key: "contacted",
    label: "Contactée",
    hint: "Premier échange fait.",
    dot: "bg-info",
    soft: "bg-info-bg text-info",
    bar: "bg-info",
  },
  {
    key: "demo",
    label: "Démonstration prévue",
    hint: "Rendez-vous ou démonstration fixé.",
    dot: "bg-gold",
    soft: "bg-warning-bg text-[#8a5a00]",
    bar: "bg-gold",
  },
  {
    key: "interested",
    label: "Intéressée",
    hint: "Veut rejoindre PEST AI.",
    dot: "bg-leaf",
    soft: "bg-brand-50 text-brand-800",
    bar: "bg-leaf",
  },
  {
    key: "opened",
    label: "Ouverte sur PEST AI",
    hint: "Organisation ouverte dans la plateforme.",
    dot: "bg-forest",
    soft: "bg-forest text-white",
    bar: "bg-forest",
  },
  {
    key: "declined",
    label: "Pas intéressée",
    hint: "Ne souhaite pas, pour l'instant.",
    dot: "bg-danger",
    soft: "bg-danger-bg text-danger",
    bar: "bg-danger/60",
  },
];

export const STAGE_BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<
  StageKey,
  StageInfo
>;

export function stageInfo(key: string): StageInfo {
  return STAGE_BY_KEY[key as StageKey] ?? STAGES[0];
}

export const SECTORS: { key: SectorKey; label: string }[] = [
  { key: "agriculture", label: "Agriculture" },
  { key: "agro_pastoral", label: "Agriculture et élevage" },
  { key: "livestock", label: "Élevage" },
  { key: "processing", label: "Transformation" },
  { key: "housing", label: "Habitat" },
  { key: "other", label: "Autre" },
];

export function sectorLabel(key: string): string {
  return SECTORS.find((s) => s.key === key)?.label ?? key;
}

export const ACTIVITY_KINDS = [
  { key: "call", label: "Appel" },
  { key: "visit", label: "Visite" },
  { key: "meeting", label: "Réunion" },
  { key: "note", label: "Note" },
] as const;

export const ACTIVITY_LABELS: Record<string, string> = {
  call: "Appel",
  visit: "Visite",
  meeting: "Réunion ou démonstration",
  note: "Note",
  stage: "Étape",
  import: "Import",
  update: "Fiche modifiée",
};

/** 1 250 000 → « 1 250 000 F CFA ». */
export function formatCapital(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${new Intl.NumberFormat("fr-FR").format(value).replace(/\u202f|\u00a0/g, " ")} F CFA`;
}

/** Initiales d'une coopérative : « Société coopérative des maraîchers de Ronkh » → « MR ». */
export function prospectInitials(name: string): string {
  const skip = new Set(["societe", "cooperative", "des", "de", "du", "la", "le", "les", "et", "d", "l"]);
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !skip.has(w));
  const letters = (words.length ? words : name.toLowerCase().split(/\s+/)).slice(0, 2).map((w) => w[0]);
  return letters.join("").toUpperCase() || "C";
}

/** Nom affiché sans le préfixe administratif répété sur toutes les fiches. */
export function shortName(name: string): string {
  const clean = name.normalize("NFC").trim();
  // « Société coopérative », « SOCIETE COOPERATIVE », « Société Coopérative »…
  const rest = clean.replace(/^soci[eé]t[eé]\s+coop[eé]rative\s+/iu, "").trim();
  if (!rest || rest === clean) return clean;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Prochaine action en retard ou pour aujourd'hui (date « AAAA-MM-JJ »). */
export function isDue(nextActionOn: string | null | undefined, today: string): boolean {
  return Boolean(nextActionOn && nextActionOn <= today);
}

export type ProspectFilters = {
  q: string;
  stage: string;
  sector: string;
  department: string;
  women: boolean;
  phone: "" | "with" | "without";
  owner: string;
  due: boolean;
  view: "liste" | "kanban";
};

/** Filtres lus dans l'adresse de la page (noms français, valeurs vérifiées). */
export function readFilters(sp: Record<string, string | undefined>): ProspectFilters {
  const stage = STAGES.some((s) => s.key === sp.etape) ? (sp.etape as string) : "";
  const sector =
    sp.filiere === "all" || SECTORS.some((s) => s.key === sp.filiere) ? (sp.filiere as string) : "";
  return {
    q: (sp.q ?? "").trim().slice(0, 80),
    stage,
    sector,
    department: (sp.departement ?? "").trim().slice(0, 80),
    women: sp.femmes === "1",
    phone: sp.telephone === "avec" ? "with" : sp.telephone === "sans" ? "without" : "",
    owner: sp.suivi === "moi" || sp.suivi === "personne" || /^[0-9a-f-]{36}$/.test(sp.suivi ?? "") ? (sp.suivi as string) : "",
    due: sp.relancer === "1",
    view: sp.vue === "kanban" ? "kanban" : "liste",
  };
}

/** Paramètres de l'API correspondant aux filtres (l'étape est appliquée par la vue liste). */
export function apiQuery(f: ProspectFilters, withStage = true) {
  return {
    ...(f.q ? { q: f.q } : {}),
    ...(withStage && f.stage ? { stage: f.stage } : {}),
    ...(f.sector ? { sector: f.sector } : {}),
    ...(f.department ? { department: f.department } : {}),
    ...(f.women ? { women_led: true } : {}),
    ...(f.phone ? { has_phone: f.phone === "with" } : {}),
    ...(f.owner ? { owner: f.owner === "moi" ? "me" : f.owner === "personne" ? "none" : f.owner } : {}),
    ...(f.due ? { due: true } : {}),
  };
}

/** Adresse de la page avec les filtres, en changeant certains d'entre eux. */
export function filtersHref(f: ProspectFilters, change: Partial<ProspectFilters> = {}): string {
  const next = { ...f, ...change };
  const p = new URLSearchParams();
  if (next.view === "kanban") p.set("vue", "kanban");
  if (next.q) p.set("q", next.q);
  if (next.stage) p.set("etape", next.stage);
  if (next.sector) p.set("filiere", next.sector);
  if (next.department) p.set("departement", next.department);
  if (next.women) p.set("femmes", "1");
  if (next.phone) p.set("telephone", next.phone === "with" ? "avec" : "sans");
  if (next.owner) p.set("suivi", next.owner);
  if (next.due) p.set("relancer", "1");
  const s = p.toString();
  return `/admin/repertoire${s ? `?${s}` : ""}`;
}

export function activeFilterCount(f: ProspectFilters): number {
  return [f.q, f.stage, f.sector, f.department, f.women, f.phone, f.owner, f.due].filter(Boolean).length;
}
