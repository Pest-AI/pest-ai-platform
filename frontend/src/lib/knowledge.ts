/**
 * Base de connaissances phytosanitaire (décision D-24) : libellés, droits, champs des formulaires.
 * Référentiel global : les appels API n'envoient pas d'en-tête X-Workspace.
 */
import "server-only";

import { cache } from "react";

import { getApi, getMe } from "@/lib/api/client";

export const getKnowledgeAccess = cache(async () => {
  const api = await getApi();
  const { data } = await api.GET("/api/v1/knowledge/access/");
  return (
    data ?? {
      can_view: false,
      can_manage: false,
      can_validate: false,
      can_edit_all: false,
      edit_scope: {} as Record<string, string[]>,
    }
  );
});

type Access = Awaited<ReturnType<typeof getKnowledgeAccess>>;
/** Volets du référentiel (tâches de l'équipe agronomique). */
export type EditKind = "varieties" | "knowledge" | "products" | "soil" | "itinerary" | "calendar" | "yield";

/**
 * Lot 42 : créer ou modifier un élément du référentiel demande une tâche ouverte sur ce volet
 * et cette culture (la console peut tout). Sans culture : une tâche du volet sur n'importe
 * quelle culture suffit. L'API applique la même règle.
 */
export function canEdit(access: Access, kind: EditKind, crops?: string | (string | null | undefined)[] | null) {
  if (!access.can_manage) return false;
  if (access.can_edit_all) return true;
  const mine = access.edit_scope?.[kind] ?? [];
  const codes = (Array.isArray(crops) ? crops : [crops]).filter((c): c is string => Boolean(c));
  return codes.length ? codes.some((c) => mine.includes(c)) : mine.length > 0;
}

/** L'administration PEST AI consulte la base depuis la console ; les agronomes depuis leur espace. */
export const isConsoleUser = cache(async () => Boolean((await getMe())?.is_platform_admin));
