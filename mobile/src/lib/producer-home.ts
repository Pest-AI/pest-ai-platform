/** Accueil du producteur (lot 20A) : règles sans écran, testées à part. */
import { SEASONS } from "./agriculture";
import { seasonForMonth } from "./pilot-crops";
import { store } from "./storage";

/** Ciel d'après le code météo WMO : soleil, nuages, pluie ou orage. */
export function sky(code: number | null | undefined): "sun" | "cloud" | "rain" | "storm" {
  if (code == null || code <= 1) return "sun";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return "cloud";
}

/** Ciel illustré de l'accueil (mêmes dessins que l'app agent, 2027). */
export function skyArtOf(code: number | null | undefined): "clear" | "partly" | "cloudy" | "rain" | "storm" {
  if (code == null || code === 0) return "clear";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return code <= 2 ? "partly" : "cloudy";
}

/** Saison en cours (« Contre-saison froide »). */
export function seasonNow(today: Date): string {
  const key = seasonForMonth(today.getMonth() + 1);
  return SEASONS[key] ?? "";
}

/** Le conseil à mettre en avant : un urgent d'abord, sinon le premier. */
export function adviceOfDay<T extends { urgent: boolean }>(items: T[]): T | null {
  return items.find((i) => i.urgent) ?? items[0] ?? null;
}

/** Pourcentage arrondi, ou « — ». */
export const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)} %`);
/** Vent en km/h arrondi, ou « — ». */
export const kmh = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)}`);

// ── Conseils « notés » aujourd'hui (lot 20B) ────────────────────────────────


const NOTED_KEY = "pestai:advice-noted";
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

/** Conseils marqués « C'est noté » aujourd'hui sur ce téléphone. */
export async function notedToday(today = new Date()): Promise<string[]> {
  try {
    const raw = await store.get(NOTED_KEY);
    const saved = raw ? (JSON.parse(raw) as { day: string; ids: string[] }) : null;
    return saved && saved.day === dayKey(today) ? saved.ids : [];
  } catch {
    return [];
  }
}

export async function noteAdvice(id: string, today = new Date()): Promise<string[]> {
  const ids = [...new Set([...(await notedToday(today)), id])];
  await store.set(NOTED_KEY, JSON.stringify({ day: dayKey(today), ids })).catch(() => undefined);
  return ids;
}

/** Conseils pas encore notés d'abord (urgents en tête), puis ceux déjà notés. */
export function orderAdvice<T extends { id: string; urgent: boolean }>(items: T[], noted: string[]): T[] {
  const fresh = items.filter((i) => !noted.includes(i.id));
  const seen = items.filter((i) => noted.includes(i.id));
  const urgentFirst = (list: T[]) => [...list.filter((i) => i.urgent), ...list.filter((i) => !i.urgent)];
  return [...urgentFirst(fresh), ...seen];
}

// ── Alertes (lot 20B) ───────────────────────────────────────────────────────

export type AlertRow = {
  id: string;
  title: string;
  sub: string;
  /** 3 : grave, 2 : à surveiller, 1 : information. */
  level: 1 | 2 | 3;
  icon: "pest" | "heat" | "rain" | "dry" | "weed" | "delay" | "weather";
  /** Conseil à écouter (voix), s'il existe. */
  adviceId: string | null;
};

const firstSentence = (text: string) => (text.split(/(?<=[.!?])\s/)[0] ?? text).trim();

/** Alertes météo du serveur et retards ou alertes météo des conseils, du plus grave au moins grave. */
export function alertRows(
  weather: { kind: string; urgent: boolean; title: string; text: string }[],
  advice: { id: string; kind: string; urgent: boolean; title: string; text: string }[],
): AlertRow[] {
  const icon = (kind: string): AlertRow["icon"] =>
    kind.includes("heat") ? "heat" : kind.includes("rain") ? "rain" : kind.includes("dry") ? "dry" : kind === "delay" ? "delay" : "weather";
  const rows: AlertRow[] = weather.map((w, i) => ({
    id: `w${i}:${w.kind}`,
    title: w.title,
    sub: firstSentence(w.text),
    level: w.urgent ? 3 : 2,
    icon: icon(w.kind),
    adviceId: null,
  }));
  for (const a of advice) {
    if (a.kind !== "delay" && !(a.kind === "weather" && a.urgent) && !(a.kind === "step" && a.urgent)) continue;
    rows.push({
      id: a.id,
      title: a.title,
      sub: firstSentence(a.text),
      level: a.urgent ? 3 : 2,
      icon: a.kind === "step" ? "weed" : icon(a.kind),
      adviceId: a.id,
    });
  }
  return rows.sort((x, y) => y.level - x.level);
}
