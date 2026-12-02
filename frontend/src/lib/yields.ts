/** Rendements de référence et production attendue (lot 6) : libellés et contrôles de saisie. */

type Tone = "success" | "warning" | "danger" | "neutral";

export const YIELD_STATE: Record<string, { label: string; tone: Tone }> = {
  no_reference: { label: "Pas de référence", tone: "neutral" },
  no_area: { label: "Surface inconnue", tone: "warning" },
  estimated: { label: "Estimé", tone: "neutral" },
  harvesting: { label: "Récolte en cours", tone: "neutral" },
  final: { label: "Récolté", tone: "success" },
  abandoned: { label: "Abandonné", tone: "neutral" },
};

/** Tonnes avec une décimale au-delà d'une tonne, sinon kilos arrondis. */
export function formatTonnes(kg: number | null | undefined): string {
  if (kg === null || kg === undefined || !Number.isFinite(kg)) return "—";
  if (Math.abs(kg) >= 1000)
    return `${(kg / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} t`;
  return `${Math.round(kg).toLocaleString("fr-FR")} kg`;
}

/** « 2 à 4 t » ; une seule valeur si les deux bornes sont égales. */
export function rangeLabel(
  low: number | null | undefined,
  high: number | null | undefined,
): string {
  if (low == null || high == null) return "—";
  if (low === high) return formatTonnes(low);
  const lt = formatTonnes(low);
  const ht = formatTonnes(high);
  const unit = (s: string) => s.split(" ").at(-1);
  return unit(lt) === unit(ht)
    ? `${lt.replace(/ (t|kg)$/, "")} à ${ht}`
    : `${lt} à ${ht}`;
}

export function gapLabel(pct: number | null | undefined): string {
  if (pct === null || pct === undefined) return "";
  if (pct === 0) return "conforme à l'estimation";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)} % par rapport à l'estimation`;
}

type Input = {
  crop: string;
  low_t_ha: number;
  typical_t_ha: number;
  high_t_ha: number;
  late_sowing_loss_pct: number | null;
  severe_problem_loss_pct: number | null;
  source: string;
};

/** Contrôles avant envoi ; l'API refait les mêmes. */
export function yieldErrors(f: Input): string[] {
  const out: string[] = [];
  if (!f.crop) out.push("Choisissez la culture.");
  const values = [f.low_t_ha, f.typical_t_ha, f.high_t_ha];
  if (values.some((v) => !Number.isFinite(v) || v <= 0))
    out.push("Les trois rendements sont obligatoires et positifs.");
  else if (!(f.low_t_ha <= f.typical_t_ha && f.typical_t_ha <= f.high_t_ha))
    out.push("Il faut bas ≤ habituel ≤ haut.");
  else if (f.high_t_ha > 200)
    out.push("Rendement haut trop élevé (200 t/ha au plus).");
  for (const p of [f.late_sowing_loss_pct, f.severe_problem_loss_pct])
    if (p !== null && (!Number.isInteger(p) || p < 0 || p > 90))
      out.push("Une perte se donne en % entier, de 0 à 90.");
  if (!f.source.trim()) out.push("Indiquez la source (SAED, ISRA, essai…).");
  return out;
}
