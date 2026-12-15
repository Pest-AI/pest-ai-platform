"use server";

/** Lot 26C : réattribuer une fiche de la base (agronome principal ; l'API revérifie). */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/i;
const KINDS = ["issue", "calendar", "itinerary", "yield"] as const;

export async function reassign(form: FormData): Promise<void> {
  const kind = String(form.get("kind") ?? "");
  const id = String(form.get("id") ?? "");
  const agronomist = String(form.get("agronomist") ?? "");
  if (!KINDS.includes(kind as (typeof KINDS)[number]) || !UUID.test(id)) return;
  const api = await getApi();
  await api.POST("/api/v1/agronomist/knowledge/assign/", {
    body: {
      kind: kind as (typeof KINDS)[number],
      id,
      agronomist: UUID.test(agronomist) ? agronomist : null,
    },
  });
  revalidatePath("/connaissances/a-valider");
}
