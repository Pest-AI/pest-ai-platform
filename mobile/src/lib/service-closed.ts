/**
 * Lot 21C : l'app du producteur n'est pas incluse dans le contrat de sa coopérative.
 * L'API le signale (`producer_app_closed`) ; l'app ferme la session et garde le message
 * pour l'écran de connexion.
 */
import { localStore } from "./local-db";

const NOTICE_STORE = localStore("pestai-avis");
const NOTICE_KEY = "service_closed";
const listeners = new Set<() => void>();

export async function noteServiceClosed(message: string): Promise<void> {
  await NOTICE_STORE.set(NOTICE_KEY, message).catch(() => undefined);
  listeners.forEach((listener) => listener());
}

/** La session s'abonne pour revenir à l'écran de connexion. */
export function onServiceClosed(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Message à montrer une fois sur l'écran de connexion (puis effacé). */
export async function takeServiceClosedNotice(): Promise<string | null> {
  const message = await NOTICE_STORE.get(NOTICE_KEY).catch(() => null);
  if (message) await NOTICE_STORE.remove(NOTICE_KEY).catch(() => undefined);
  return message || null;
}
