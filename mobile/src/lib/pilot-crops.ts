/**
 * Cultures du pilote (lot 19F, décision du fondateur) : riz, oignon, tomate, maïs, piment.
 * Quatre autres arrivent bientôt (affichées grisées). Le semis prévu se choisit au mois ; la
 * saison en découle (calendrier de la Vallée du fleuve Sénégal).
 */
import { type CropPlan } from "./crop-intents";

export const PILOT_CROPS = ["rice", "onion", "tomato", "maize", "chili"] as const;
export const PILOT_NAMES: Record<string, string> = {
  rice: "Riz",
  onion: "Oignon",
  tomato: "Tomate",
  maize: "Maïs",
  chili: "Piment",
};
export const SOON_CROPS = ["Chou", "Pomme de terre", "Gombo", "Patate douce"] as const;

/** Cultures du pilote présentes dans le référentiel (dans l'ordre du pilote). */
export function pilotCrops(referential: { code: string; name_fr: string }[] | null): { code: string; name: string }[] {
  const known = new Map((referential ?? []).map((c) => [c.code, c.name_fr]));
  return PILOT_CROPS.filter((code) => !referential || known.has(code)).map((code) => ({
    code,
    name: known.get(code) ?? PILOT_NAMES[code] ?? code,
  }));
}

const MONTHS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

/** Saison d'un semis au mois `m` (1–12) : hivernage, contre-saison froide ou chaude. */
export function seasonForMonth(m: number): "rainy" | "cold_dry" | "hot_dry" {
  if (m >= 7 && m <= 10) return "rainy";
  if (m >= 11 || m <= 2) return "cold_dry";
  return "hot_dry";
}

/** Les `n` mois à venir (celui en cours compris) : valeur « AAAA-MM-15 », libellé court. */
export function sowingMonths(today: Date, n = 4): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 15);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    out.push({ value: `${d.getFullYear()}-${mm}-15`, label: MONTHS[d.getMonth()] ?? mm });
  }
  return out;
}

/** Mois choisi pour toutes les cultures prévues (vide s'ils diffèrent ou si rien n'est choisi). */
export function commonSowing(plans: CropPlan[]): string {
  const all = new Set(plans.map((p) => p.sowing));
  return all.size === 1 ? ([...all][0] ?? "") : "";
}

/** Ajoute ou retire une culture ; elle reprend le mois commun déjà choisi. */
export function toggleCrop(plans: CropPlan[], crop: string): CropPlan[] {
  if (plans.some((p) => p.crop === crop)) return plans.filter((p) => p.crop !== crop);
  const sowing = commonSowing(plans);
  const season = sowing ? seasonForMonth(Number(sowing.slice(5, 7))) : "";
  return [...plans, { crop, season, sowing }];
}

/** Fixe le mois de semis (et la saison) de toutes les cultures prévues. */
export function setSowing(plans: CropPlan[], sowing: string): CropPlan[] {
  const season = sowing ? seasonForMonth(Number(sowing.slice(5, 7))) : "";
  return plans.map((p) => ({ ...p, sowing, season }));
}

/** « Oignon, tomate · janvier ». */
export function cropsSummary(plans: CropPlan[], names: Record<string, string>): string {
  if (!plans.length) return "Pas encore décidé";
  const list = plans.map((p, i) => {
    const n = names[p.crop] ?? PILOT_NAMES[p.crop] ?? p.crop;
    return i === 0 ? n : n.toLowerCase();
  });
  const sowing = commonSowing(plans);
  const month = sowing
    ? new Date(`${sowing}T12:00:00`).toLocaleDateString("fr-FR", { month: "long" })
    : "";
  return [list.join(", "), month].filter(Boolean).join(" · ");
}
