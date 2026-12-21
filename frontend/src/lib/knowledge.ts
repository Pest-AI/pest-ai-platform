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
  return data ?? { can_view: false, can_manage: false, can_validate: false };
});

/** L'administration PEST AI consulte la base depuis la console ; les agronomes depuis leur espace. */
export const isConsoleUser = cache(async () => Boolean((await getMe())?.is_platform_admin));
