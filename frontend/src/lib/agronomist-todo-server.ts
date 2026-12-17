/** Lot 26E : « À faire » de l'agronome, chargé une seule fois par rendu (page et pastille). */
import "server-only";

import { cache } from "react";

import { getApi } from "@/lib/api/client";

export const getAgronomistTodo = cache(async () => {
  const api = await getApi();
  return api.GET("/api/v1/agronomist/todo/");
});

/** Nombre de choses urgentes, pour la pastille de la barre latérale ; 0 en cas d'erreur. */
export async function getUrgentTodoCount(): Promise<number> {
  try {
    const { data } = await getAgronomistTodo();
    return data?.counts?.urgent ?? 0;
  } catch {
    return 0;
  }
}
