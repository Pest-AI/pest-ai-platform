"use server";

import { revalidatePath } from "next/cache";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ResolveState = {
  status: "idle" | "error" | "done";
  message?: string;
};
const UUID = /^[0-9a-f-]{36}$/;

/** Tranche un conflit de saisie : garder le bureau ou appliquer la saisie terrain (lot 15). */
export async function resolveConflict(
  _prev: ResolveState,
  form: FormData,
): Promise<ResolveState> {
  const id = String(form.get("id") ?? "");
  const decision =
    form.get("decision") === "apply_client" ? "apply_client" : "keep_server";
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 1000);
  if (!UUID.test(id)) return { status: "error", message: "Conflit inconnu." };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/sync/conflicts/{id}/resolve/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
      body: { decision, note },
    },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/conflits");
  return { status: "done" };
}
