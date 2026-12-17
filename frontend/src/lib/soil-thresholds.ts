/** Contrôles des seuils de sol avant envoi (lot 16) ; l'API revérifie tout. */
export type ThresholdBounds = {
  alert_low: string;
  ideal_min: string;
  ideal_max: string;
  alert_high: string;
  source: string;
};

const num = (v: string) => {
  const t = v.trim().replace(",", ".");
  return t === "" ? null : Number(t);
};

export function thresholdErrors(f: ThresholdBounds): string[] {
  const bounds = [f.alert_low, f.ideal_min, f.ideal_max, f.alert_high].map(num);
  const errors: string[] = [];
  if (bounds.some((b) => b !== null && !Number.isFinite(b)))
    errors.push("Une borne n'est pas un nombre.");
  const known = bounds.filter(
    (b): b is number => b !== null && Number.isFinite(b),
  );
  if (!known.length) errors.push("Indiquez au moins une borne.");
  if (known.some((b, i) => i > 0 && b < known[i - 1]!))
    errors.push("Il faut alerte basse ≤ idéal min ≤ idéal max ≤ alerte haute.");
  if (!f.source.trim()) errors.push("La source est obligatoire.");
  return errors;
}

/** « 6,0 – 7,0 » ; « ≤ 7,0 » ; « — ». */
export function span(lo: string | null, hi: string | null): string {
  const f = (v: string) =>
    Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  if (lo !== null && hi !== null) return `${f(lo)} – ${f(hi)}`;
  if (lo !== null) return `≥ ${f(lo)}`;
  if (hi !== null) return `≤ ${f(hi)}`;
  return "—";
}

/** Contrôles d'une dose avant envoi (lot 16b). */
export function doseErrors(f: {
  product: string;
  dose_min: string;
  dose_max: string;
  days_before_sowing: string;
  source: string;
}): string[] {
  const lo = num(f.dose_min);
  const hi = num(f.dose_max);
  const errors: string[] = [];
  if (!f.product.trim()) errors.push("Indiquez le produit.");
  if (
    lo === null ||
    hi === null ||
    !Number.isFinite(lo) ||
    !Number.isFinite(hi)
  )
    errors.push("Indiquez la dose minimale et maximale.");
  else if (lo <= 0 || lo > hi) errors.push("Il faut 0 < dose min ≤ dose max.");
  const days = num(f.days_before_sowing);
  if (days !== null && (!Number.isInteger(days) || days < 0 || days > 120))
    errors.push("Jours avant le semis : entre 0 et 120.");
  if (!f.source.trim()) errors.push("La source est obligatoire.");
  return errors;
}
