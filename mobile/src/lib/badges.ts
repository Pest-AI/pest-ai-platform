/**
 * Pastilles des raccourcis (lot 8) : nombre de nouveautés par raccourci, d'après les
 * notifications non lues de la personne (par type) et, pour l'itinéraire, le paquet gardé
 * sur le téléphone. Gardées pour l'affichage sans réseau.
 */
import type { ApiClient } from "./api";
import { cachedGet } from "./offline-cache";

export type ByKind = { unread: Record<string, number>; urgent: Record<string, number> };

/** Types de notification lus à l'ouverture de chaque écran. */
export const SCREEN_KINDS: Record<string, string[]> = {
  demandes: ["help_request", "declaration_new"],
  aide: ["help_reply"],
  diagnostics: ["diagnostic_answered"],
};

export async function loadBadges(api: ApiClient): Promise<ByKind> {
  try {
    const r = await cachedGet<ByKind>(api, "/api/v1/notifications/by-kind/");
    return r.data;
  } catch {
    return { unread: {}, urgent: {} };
  }
}

export function countOf(b: ByKind | null, kinds: string[]): number {
  if (!b) return 0;
  return kinds.reduce((n, k) => n + (b.unread[k] ?? 0), 0);
}

export function urgentOf(b: ByKind | null, kinds: string[]): boolean {
  return Boolean(b && kinds.some((k) => (b.urgent[k] ?? 0) > 0));
}

/** Texte de la pastille : « 9+ » au-delà de 9, rien à zéro. */
export function badgeText(n: number): string | null {
  if (n <= 0) return null;
  return n > 9 ? "9+" : String(n);
}

/** À l'ouverture d'un écran : ses nouveautés sont vues. Sans réseau, rien n'est perdu. */
export async function markSeen(api: ApiClient, screen: keyof typeof SCREEN_KINDS): Promise<void> {
  const kinds = SCREEN_KINDS[screen];
  if (!kinds?.length) return;
  await api.request("/api/v1/notifications/read-kinds/", { method: "POST", body: { kinds } }).catch(() => undefined);
}
