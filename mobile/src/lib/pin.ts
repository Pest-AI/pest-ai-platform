/**
 * Code PIN à 6 chiffres (lot 19G). Les règles qui comptent sont sur le serveur ; l'app refuse
 * tout de suite les codes trop simples et garde le dernier compte connecté sur ce téléphone
 * (prénom, nom, numéro), pour ouvrir directement le clavier du code.
 */
import { localStore } from "./local-db";

export const PIN_LENGTH = 6;
const WEAK = new Set(["123456", "654321", "121212", "123123", "112233", "102030", "111222", "696969", "159753"]);

/** Message si le code est trop simple, sinon null (mêmes règles que le serveur). */
export function weakPin(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return "Le code fait 6 chiffres.";
  const d = [...pin].map(Number);
  const steps = new Set(d.slice(1).map((x, i) => x - (d[i] as number)));
  const sequence = steps.size === 1 && (steps.has(1) || steps.has(-1));
  const repeated = pin.slice(0, 2).repeat(3) === pin || pin.slice(0, 3).repeat(2) === pin;
  if (new Set(pin).size === 1 || WEAK.has(pin) || sequence || repeated) return "Code trop simple";
  return null;
}

/** « +221 77 ••• •• 67 » : le numéro sans le montrer en entier. */
export function maskPhone(e164: string): string {
  const m = /^\+221(\d{2})\d{5}(\d{2})$/.exec(e164);
  if (m) return `+221 ${m[1]} ••• •• ${m[2]}`;
  return e164.length > 6 ? `${e164.slice(0, 4)} ••• ${e164.slice(-2)}` : e164;
}

export function initials(first: string, last: string): string {
  return `${first.trim()[0] ?? ""}${last.trim()[0] ?? ""}`.toUpperCase() || "?";
}

// ── Dernier compte connecté sur ce téléphone ─────────────────────────────

export type KnownAccount = { phone: string; first: string; last: string; hasPin: boolean };

const store = localStore("pestai-session");
const KEY = "last-account";

export async function lastAccount(): Promise<KnownAccount | null> {
  try {
    const raw = await store.get(KEY);
    return raw ? (JSON.parse(raw) as KnownAccount) : null;
  } catch {
    return null;
  }
}

export async function rememberAccount(account: KnownAccount): Promise<void> {
  await store.set(KEY, JSON.stringify(account)).catch(() => undefined);
}

export async function forgetAccount(): Promise<void> {
  await store.remove(KEY).catch(() => undefined);
}

// ── Mot de passe tapé à la connexion, gardé en mémoire pour choisir le premier code ──

let handoff: { password: string; until: number } | null = null;

/** Gardé 10 minutes en mémoire seulement (jamais écrit sur le téléphone). */
export function keepPasswordForPin(password: string, now = Date.now()): void {
  handoff = { password, until: now + 10 * 60_000 };
}

/** Le mot de passe, une seule fois. */
export function takePasswordForPin(now = Date.now()): string | null {
  const h = handoff;
  handoff = null;
  return h && h.until > now ? h.password : null;
}

/** Le mot de passe, sans l'effacer (l'écran l'efface une fois le code enregistré). */
export function peekPasswordForPin(now = Date.now()): string | null {
  return handoff && handoff.until > now ? handoff.password : null;
}

export function hasPasswordForPin(now = Date.now()): boolean {
  return Boolean(handoff && handoff.until > now);
}
