"use server";

/** Rédacteurs du site (lot Ressources) : désignés et retirés par les super-admins. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type EditorState = { status: "idle" | "error" | "done"; message?: string };

export async function addEditor(_prev: EditorState, form: FormData): Promise<EditorState> {
  const phone = String(form.get("phone_number") ?? "").trim();
  if (!phone) return { status: "error", message: "Indiquez le numéro de téléphone du compte." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/content-editors/", {
    body: { phone_number: phone },
  });
  if (!response.ok) {
    if (response.status === 403) return { status: "error", message: "Réservé aux super-admins." };
    return { status: "error", message: apiErrorMessage(error, "Le rédacteur n'a pas été ajouté.") };
  }
  revalidatePath("/admin/ressources/redacteurs");
  return { status: "done", message: "Rédacteur ajouté. Il activera la double authentification à sa prochaine connexion." };
}

export async function removeEditor(form: FormData) {
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const api = await getApi();
  await api.DELETE("/api/v1/platform/content-editors/{id}/", { params: { path: { id } } });
  revalidatePath("/admin/ressources/redacteurs");
}
