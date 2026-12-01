/** Consommation et coûts (console PEST AI) : formats et mois. Montants en dollars US. */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** « 0,70 $ », « 12 $ », « 0,0042 $ » (petits montants : 4 décimales pour rester lisibles). */
export function usd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "—";
  const abs = Math.abs(value);
  const digits = abs === 0 ? 0 : abs < 0.1 ? 4 : abs < 100 ? 2 : 0;
  return `${value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits })} $`;
}

/** Équivalent en FCFA si un taux a été saisi avec le budget, sinon chaîne vide. */
export function xof(valueUsd: number, rate: number | null | undefined): string {
  if (!rate) return "";
  return `≈ ${Math.round(valueUsd * rate).toLocaleString("fr-FR")} FCFA`;
}

/** « 1,2 M », « 850 k », « 420 » tokens. */
export function tokens(n: number): string {
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `${Math.round(n / 1_000).toLocaleString("fr-FR")} k`;
  return n.toLocaleString("fr-FR");
}

export function monthLabel(month: string, short = false): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(
    "fr-FR",
    short
      ? { month: "short", timeZone: "UTC" }
      : { month: "long", year: "numeric", timeZone: "UTC" },
  ).format(new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, 1)));
}

/** Mois valide (AAAA-MM) et pas dans le futur ; sinon le mois en cours. */
export function pickMonth(
  value: string | undefined,
  today = new Date(),
): string {
  const current = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;
  return value && MONTH.test(value) && value <= current ? value : current;
}

/** Les 12 derniers mois, du plus récent au plus ancien. */
export function lastMonths(today = new Date(), count = 12): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1),
    );
    out.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  }
  return out;
}

/** Catégories de coûts fixes (mêmes codes que l'API). */
export const COST_CATEGORIES: [string, string][] = [
  ["hosting", "Hébergement"],
  ["database", "Base de données"],
  ["storage", "Stockage des fichiers"],
  ["messaging", "SMS et messages"],
  ["domain", "Noms de domaine"],
  ["tools", "Outils et licences"],
  ["other", "Autre"],
];
