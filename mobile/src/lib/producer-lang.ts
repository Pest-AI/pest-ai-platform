/**
 * Langue du producteur (lot 20A) : gardée sur le téléphone (lecture sans réseau, conseils et
 * aide) et sur son compte (alertes, SMS et voix envoyés par le serveur).
 */
import type { ApiClient } from "./api";
import { store } from "./storage";

export const LANG_KEY = "pestai:producer-lang";
export type ProducerLang = "fr" | "wo";

export const LANG_SHORT: Record<ProducerLang, string> = { fr: "FR", wo: "WO" };
export const LANG_LABEL: Record<ProducerLang, string> = { fr: "Français", wo: "Wolof" };

export const asLang = (v: string | null | undefined): ProducerLang => (v === "wo" ? "wo" : "fr");

/** Langue du téléphone, sinon celle du compte. */
export async function producerLang(fallback?: string | null): Promise<ProducerLang> {
  const local = await store.get(LANG_KEY).catch(() => null);
  return asLang(local ?? fallback);
}

/** Change la langue ici tout de suite, et sur le compte si le réseau répond. */
export async function setProducerLang(api: ApiClient, lang: ProducerLang): Promise<void> {
  await store.set(LANG_KEY, lang).catch(() => undefined);
  await api.request("/api/v1/me/", { method: "PATCH", body: { preferred_language: lang } }).catch(() => undefined);
}
