/** Calendriers culturaux (lot 4) : libellés et contrôles de saisie (l'API revérifie tout). */

export const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

const LENGTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

type Input = {
  crop: string;
  sowing_start_month: number;
  sowing_start_day: number;
  sowing_end_month: number;
  sowing_end_day: number;
  harvest_min_days: number;
  harvest_max_days: number;
  stages: { name: string; start_day: number; end_day: number }[];
};

const valid = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;

export function calendarErrors(c: Input): string[] {
  const errors: string[] = [];
  if (!c.crop) errors.push("Choisissez la culture.");
  for (const [label, d, m] of [
    ["début", c.sowing_start_day, c.sowing_start_month],
    ["fin", c.sowing_end_day, c.sowing_end_month],
  ] as const) {
    if (!valid(m, 1, 12) || !valid(d, 1, LENGTH[m - 1] ?? 31))
      errors.push(`Date de ${label} de semis invalide.`);
  }
  if (!valid(c.harvest_min_days, 1, 400) || !valid(c.harvest_max_days, 1, 400))
    errors.push("Durées jusqu'à la récolte : 1 à 400 jours.");
  else if (c.harvest_min_days > c.harvest_max_days)
    errors.push("La récolte au plus tôt dépasse la récolte au plus tard.");
  c.stages.forEach((s, i) => {
    if (!s.name.trim()) errors.push(`Stade ${i + 1} : nom obligatoire.`);
    if (
      !valid(s.start_day, 0, 400) ||
      !valid(s.end_day, 0, 400) ||
      s.start_day > s.end_day
    )
      errors.push(`Stade ${i + 1} : jours invalides.`);
  });
  return errors;
}

export const DELAY_TONE: Record<string, "danger" | "warning" | "neutral"> = {
  danger: "danger",
  warning: "warning",
  info: "neutral",
};
