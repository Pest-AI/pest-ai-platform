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
