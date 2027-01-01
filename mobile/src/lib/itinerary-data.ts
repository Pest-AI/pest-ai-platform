/** Chargement du paquet des itinéraires et des saisies du téléphone pas encore dans le paquet. */
import { NetworkError } from "./api";
import { api } from "./client";
import type { LocalCheck, Pack } from "./itinerary";
import { cachedGet, cachedOnly } from "./offline-cache";
import { listOps } from "./outbox";

export const PACK_PATH = "/api/v1/itineraries/field-pack/";

export type Loaded = {
  pack: Pack | null;
  offline: boolean;
  savedAt: string | null;
};

/** Réseau d'abord (copie gardée), sinon la dernière copie ; `null` si rien n'a été téléchargé. */
export async function loadPack(
  workspace: string,
  network = true,
): Promise<Loaded> {
  if (!network) {
    const pack = await cachedOnly<Pack>(PACK_PATH, { workspace });
    return { pack, offline: true, savedAt: pack?.generated_at ?? null };
  }
  try {
    const r = await cachedGet<Pack>(api, PACK_PATH, { workspace });
    return { pack: r.data, offline: r.offline, savedAt: r.savedAt };
  } catch (e) {
    if (e instanceof NetworkError)
      return { pack: null, offline: true, savedAt: null };
    throw e;
  }
}

/** Étapes cochées sur ce téléphone : en attente d'envoi, ou envoyées après le paquet. */
export async function localChecks(
  workspace: string,
  pack: Pack | null,
): Promise<LocalCheck[]> {
  const since = pack ? Date.parse(pack.generated_at) : 0;
  return (await listOps())
    .filter(
      (o) =>
        o.entity_type === "itinerary_check" &&
        o.workspace === workspace &&
        (o.status === "pending" ||
          (o.status === "applied" &&
            o.sent_at !== undefined &&
            Date.parse(o.sent_at) > since)),
    )
    .map((o) => ({
      cycle: String(o.params.cycle ?? ""),
      step: String(o.payload.step ?? ""),
      status: o.payload.status as LocalCheck["status"],
      done_on: (o.payload.done_on as string | null) ?? null,
      note: typeof o.payload.note === "string" ? o.payload.note : "",
      condition: typeof o.payload.condition === "string" ? o.payload.condition : "",
      signs: Array.isArray(o.payload.signs) ? (o.payload.signs as string[]) : [],
      at: o.client_created_at,
    }));
}

/**
 * « Mes champs » du producteur (lot 20B) : même paquet, mais avec aussi les cycles que ses
 * coopératives suivent (non cochables : l'agent les valide). Copie gardée pour le hors ligne.
 */
export async function loadMyFields(workspace: string): Promise<Loaded> {
  try {
    const r = await cachedGet<Pack>(api, "/api/v1/me/fields/", { workspace });
    return { pack: r.data, offline: r.offline, savedAt: r.savedAt };
  } catch (e) {
    if (e instanceof NetworkError) return { pack: null, offline: true, savedAt: null };
    throw e;
  }
}
