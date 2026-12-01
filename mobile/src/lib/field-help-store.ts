/** Aide de terrain calculée à l'envoi d'une demande, gardée sur le téléphone (par observation). */
import type { Suggestion } from "./field-guide";
import { localStore } from "./local-db";

const store = localStore("pestai-aide-terrain");

export async function saveHelp(
  observation: string,
  help: Suggestion[],
): Promise<void> {
  await store.set(observation, JSON.stringify(help));
}

export async function loadHelp(
  observation: string,
): Promise<Suggestion[] | null> {
  const raw = await store.get(observation).catch(() => null);
  return raw ? (JSON.parse(raw) as Suggestion[]) : null;
}
