"use server";

import { revalidatePath } from "next/cache";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type HandleState = {
  status: "idle" | "error" | "done";
  message?: string;
};
const UUID = /^[0-9a-f-]{36}$/;

/** Marque une demande d'aide traitée ; la réponse est lue par le producteur dans son app. */
export async function handleHelp(
  _prev: HandleState,
  form: FormData,
): Promise<HandleState> {
  const id = String(form.get("id") ?? "");
  const reply = String(form.get("reply") ?? "")
    .trim()
    .slice(0, 2000);
  if (!UUID.test(id)) return { status: "error", message: "Demande inconnue." };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/help-requests/{id}/handle/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
      body: { reply },
    },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/demandes-aide");
  return { status: "done" };
}
