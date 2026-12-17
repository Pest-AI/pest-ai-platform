"use server";

import { revalidatePath } from "next/cache";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type RetryState = { status: "idle" | "error" | "done"; message?: string };
const UUID = /^[0-9a-f-]{36}$/;

/** Renvoie un SMS en échec (lot 17). */
export async function retrySms(_prev: RetryState, form: FormData): Promise<RetryState> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { status: "error", message: "SMS inconnu." };
  const workspace = await currentWorkspace();
  if (!workspace) return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/sms/{id}/retry/", {
    params: { header: { "X-Workspace": workspace }, path: { id } },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/sms");
  return { status: "done" };
}
