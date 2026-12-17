/**
 * Campagnes de référence (lot 24E) : règles d'affichage partagées par la console et l'assistant.
 * Règle (14/12/2026) : on propose les campagnes de la zone choisie qui sont actuelles selon le
 * calendrier (fin pas encore passée) ; l'année est présélectionnée sur l'année en cours.
 */

export const REFERENCE_STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  draft: { label: "Brouillon", tone: "warning" },
  published: { label: "Publiée", tone: "success" },
  retired: { label: "Retirée", tone: "neutral" },
};

/** Années proposées dans le sélecteur : l'année d'avant, l'année en cours et les deux suivantes. */
export function yearOptions(today: Date = new Date()): number[] {
  const y = today.getFullYear();
  return [y - 1, y, y + 1, y + 2];
}

/** Année lue dans l'URL, sinon l'année en cours. */
export function pickYear(
  raw: string | undefined,
  today: Date = new Date(),
): number {
  const n = Number(raw);
  return yearOptions(today).includes(n) ? n : today.getFullYear();
}

type Phase = { label: string; tone: "success" | "warning" | "neutral" };

/** Où en est la campagne à la date du jour (dates au format AAAA-MM-JJ). */
export function phaseOf(
  ref: {
    start_date: string;
    sowing_start: string;
    sowing_end: string;
    end_date: string;
  },
  today: string = new Date().toISOString().slice(0, 10),
): Phase {
  if (today > ref.end_date) return { label: "Terminée", tone: "neutral" };
  if (today < ref.start_date) return { label: "À venir", tone: "neutral" };
  if (today < ref.sowing_start)
    return { label: "Préparation", tone: "warning" };
  if (today <= ref.sowing_end)
    return { label: "Semis en cours", tone: "success" };
  return { label: "Saison en cours", tone: "success" };
}
