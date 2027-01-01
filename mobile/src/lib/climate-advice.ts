/**
 * ADR-0014 : conseil météo de la semaine, proposé par l'IA, relu et envoyé par l'agent.
 * Logique sans affichage (testée à part).
 */

/** Un SMS : 160 caractères moins « PEST AI: ». */
export const SMS_LIMIT = 150;
export const MAX_TEXT = 300;

/** Caractères qui comptent double dans un SMS (alphabet GSM étendu). */
const DOUBLE = new Set(["^", "{", "}", "\\", "[", "~", "]", "|", "€"]);

/** Longueur du texte dans un SMS (les accents sont retirés à l'envoi, un caractère chacun). */
export function smsLength(text: string): number {
  let n = 0;
  for (const ch of text.trim().replace(/\s+/g, " ")) n += DOUBLE.has(ch) ? 2 : 1;
  return n;
}

export function smsHint(text: string): { label: string; over: boolean } {
  const n = smsLength(text);
  if (n > SMS_LIMIT) return { label: `${n} / ${SMS_LIMIT} : trop long, le SMS sera coupé`, over: true };
  return { label: `${n} / ${SMS_LIMIT} caractères · 1 SMS`, over: false };
}

/** Demandes rapides à l'IA. */
export const QUICK_ASKS = ["Plus court", "Parle de la chaleur", "Parle de l'irrigation", "Parle de la récolte"] as const;

/** Mots refusés par le serveur : un conseil météo ne parle jamais de produit ni de dose. */
const CHEMICAL = ["insecticide", "fongicide", "herbicide", "pesticide", "nématicide", "acaricide", "traitement chimique", "pulvéris", "matière active", "g/l", "ml/", "l/ha", "kg/ha"];

export function hasChemical(text: string): boolean {
  const low = text.toLowerCase();
  return CHEMICAL.some((w) => low.includes(w));
}

export type Audience = { everyone: boolean; crop: string; producers: string[] };

export function audienceReady(a: Audience): boolean {
  return a.everyone || a.producers.length > 0;
}

export function audienceBody(a: Audience) {
  return a.everyone ? { everyone: true, crop: a.crop, producers: [] } : { everyone: false, crop: "", producers: a.producers };
}

export type Source = "ai" | "ai_edited" | "rules" | "manual";

/** Source envoyée : le serveur marque « modifié » si le texte diffère de la proposition. */
export function sendSource(draftSource: Source | null): Source {
  return draftSource ?? "manual";
}

export function sendProblem(text: string, bySms: boolean, byApp: boolean, a: Audience): string | null {
  const t = text.trim();
  if (!audienceReady(a)) return "Choisissez au moins un producteur.";
  if (t.length < 10) return "Écrivez le conseil (10 caractères au moins).";
  if (t.length > MAX_TEXT) return `${MAX_TEXT} caractères au plus.`;
  if (hasChemical(t)) return "Pas de produit ni de dose dans un conseil météo : passez par l'agronome.";
  if (!bySms && !byApp) return "Choisissez au moins un canal : SMS ou application.";
  return null;
}

export type Day = { day: string; rain_mm: number | null; tmax_c: number | null };

const WEEKDAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export function dayLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return WEEKDAYS[d.getDay()] ?? iso;
}

export function forecastTotals(days: Day[]): { rain: number; peak: number | null } {
  const rain = days.reduce((s, d) => s + (d.rain_mm ?? 0), 0);
  const temps = days.map((d) => d.tmax_c).filter((v): v is number => v != null);
  return { rain: Math.round(rain), peak: temps.length ? Math.round(Math.max(...temps)) : null };
}

export function recipientsLabel(n: number): string {
  return n === 1 ? "1 producteur" : `${n} producteurs`;
}
