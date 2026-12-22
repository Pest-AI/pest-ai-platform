/**
 * Diagnostics (semaine 5) : libellés et règles d'affichage partagés par le Web OS.
 * La revue est réservée à l'équipe agronomique PEST AI (même droit que la gestion de la
 * base de connaissances) ; le demandeur ne voit que la réponse validée.
 */
export const DIAGNOSTIC_STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  queued: { label: "En attente d'analyse", tone: "neutral" },
  analysing: { label: "Analyse en cours", tone: "neutral" },
  to_review: { label: "Chez l'agronome", tone: "warning" },
  validated: { label: "Réponse validée", tone: "success" },
  rejected: { label: "Non concluant", tone: "danger" },
};

export const QUEUE_TABS: [string, string][] = [
  ["to_review", "À examiner"],
  ["in_progress", "Analyse en cours"],
  ["validated", "Validés"],
  ["rejected", "Rejetés"],
  ["followups", "Suivis à faire"],
];

export const FOLLOWUP_OUTCOMES: [string, string][] = [
  ["resolved", "Problème réglé"],
  ["improving", "En amélioration"],
  ["not_resolved", "Pas réglé"],
  ["no_news", "Pas de nouvelles"],
];

export const IMAGE_QUALITY: Record<string, string> = {
  good: "Photos nettes",
  usable: "Photos exploitables",
  poor: "Photos insuffisantes",
  not_a_plant: "Pas une plante",
};

/** Attente depuis la demande, en clair. */
export function waited(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} j`;
}

export function confidenceLabel(value: unknown): string {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "—";
  return `${Math.round(Math.min(1, Math.max(0, n)) * 100)} %`;
}

/**
 * Lot 26D : une demande sans réponse remonte aux principaux (24 h si gravité forte, 72 h
 * sinon). Badge de la file : remontée (rouge), ou bientôt (or, dans les 12 dernières heures).
 */
export function escalationBadge(
  e: { escalated: boolean; hours: number } | null | undefined,
): { tone: "danger" | "warning"; text: string } | null {
  if (!e) return null;
  if (e.escalated)
    return {
      tone: "danger",
      text:
        e.hours > 0
          ? `Remontée aux principaux · +${e.hours} h`
          : "Remontée aux principaux",
    };
  if (e.hours <= 12)
    return { tone: "warning", text: `Remonte dans ${e.hours} h` };
  return null;
}
