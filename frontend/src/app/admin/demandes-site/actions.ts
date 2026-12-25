"use server";

/**
 * Suivi d'une demande du site (lot Site 4B) : statut et note interne. Tout passe par le
 * serveur Next.js (ADR-0008) ; l'API revérifie la permission de la console.
 */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { isStatus } from "@/lib/website-requests";

export type ActionState = {
  status: "idle" | "error" | "done";
  message?: string;
};

export async function saveFollowUp(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id))
    return { status: "error", message: "Demande introuvable." };
  const status = String(form.get("status") ?? "");
  const api = await getApi();
  const { error, response } = await api.PATCH(
    "/api/v1/platform/website-requests/{id}/",
    {
      params: { path: { id } },
      body: {
        ...(isStatus(status) ? { status } : {}),
        internal_note: String(form.get("internal_note") ?? "").trim(),
      },
    },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/admin/demandes-site");
  revalidatePath(`/admin/demandes-site/${id}`);
  return { status: "done", message: "Suivi enregistré." };
}
