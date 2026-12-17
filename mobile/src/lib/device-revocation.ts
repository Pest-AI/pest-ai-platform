/**
 * Téléphone perdu ou volé (lot 15). Quand PEST AI bloque l'appareil dans sa console, l'API
 * refuse toute requête qui porte son identifiant (`X-Device`) avec le code `device_revoked`.
 * L'app efface alors tout ce qu'elle garde : saisies pas encore envoyées, copies hors ligne,
 * brouillons, profil. Un avis est gardé pour l'écran de connexion.
 */
import { localStore } from "./local-db";
import { wipeOutbox } from "./outbox";
import { clearParcelCache } from "./parcel-cache";

const NOTICE_STORE = localStore("pestai-avis");
const NOTICE_KEY = "device_revoked";
/** Bases locales de l'app (IndexedDB dans le navigateur). */
const LOCAL_STORES = ["pestai-terrain", "pestai-brouillons", "pestai-aide-terrain", "pestai-session"];

export async function wipeDeviceData(): Promise<void> {
  await wipeOutbox();
  await clearParcelCache();
  await Promise.all(LOCAL_STORES.map((name) => localStore(name).clear().catch(() => undefined)));
  await NOTICE_STORE.set(NOTICE_KEY, "1").catch(() => undefined);
}

/** Avis à montrer une fois sur l'écran de connexion (puis effacé). */
export async function takeRevocationNotice(): Promise<boolean> {
  const seen = await NOTICE_STORE.get(NOTICE_KEY).catch(() => null);
  if (seen) await NOTICE_STORE.remove(NOTICE_KEY).catch(() => undefined);
  return Boolean(seen);
}
