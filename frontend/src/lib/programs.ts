/**
 * Lot 43A : espace de l'organisation porteuse d'un programme (D-04).
 * Les chiffres arrivent déjà agrégés et masqués par l'API ; ces fonctions ne font que les afficher.
 */
import type { components } from "@/lib/api/schema";

export type ProgramOverview = components["schemas"]["ProgramOverview"];
export type ProgramFigures = components["schemas"]["ProgramParticipantFigures"];
export type MaskedCount = components["schemas"]["MaskedCount"];

/** Organisations qui portent un programme : leur espace Web OS est l'espace programme. */
export const CARRIER_TYPES = ["ngo", "institution", "public_agency", "company"];

export function isCarrier(
  organizationType: string | null | undefined,
): boolean {
  return CARRIER_TYPES.includes(organizationType ?? "");
}

const NUMBER = new Intl.NumberFormat("fr-FR");

/** Un comptage : « Masqué » sous 5 personnes, « — » si l'API n'a rien. */
export function showCount(
  c: MaskedCount | null | undefined,
  unit = "",
): string {
  if (!c) return "—";
  if (c.masked) return "Masqué";
  if (c.value === null || c.value === undefined) return "—";
  return `${NUMBER.format(c.value)}${unit}`;
}

export function showHectares(ha: number | null | undefined): string {
  if (ha === null || ha === undefined) return "Masqué";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(ha)} ha`;
}

export const SHARING_LABELS: Record<
  string,
  { label: string; tone: "neutral" | "success" }
> = {
  aggregated: { label: "Agrégé", tone: "neutral" },
  detailed: { label: "Détail autorisé", tone: "success" },
};

export const FRESHNESS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  fresh: { label: "À jour", tone: "success" },
  stale: { label: "Pas de visite récente", tone: "warning" },
  none: { label: "Aucune visite", tone: "warning" },
  masked: { label: "Masqué", tone: "neutral" },
};

/** Programme affiché : celui demandé s'il appartient à l'organisation, sinon le premier en cours. */
export function pickProgram<P extends { id: string; status: string }>(
  programs: P[],
  wanted?: string | null,
): P | null {
  if (wanted) {
    const found = programs.find((p) => p.id === wanted);
    if (found) return found;
  }
  return programs.find((p) => p.status === "active") ?? programs[0] ?? null;
}
