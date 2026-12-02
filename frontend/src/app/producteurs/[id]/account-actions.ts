"use server";

/** Ouverture du compte d'un producteur (lot 7) : coopérative ou console PEST AI. */
import { revalidatePath } from "next/cache";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type AccountResult =
  | { status: "error"; message: string }
  | {
      status: "done";
      phone: string;
      code: string | null;
      granted: string[];
    };

const UUID = /^[0-9a-f-]{36}$/;

export async function openProducerAccount(
  id: string,
  scope: "org" | "platform" = "org",
): Promise<AccountResult> {
  if (!UUID.test(id))
    return { status: "error", message: "Producteur inconnu." };
  const api = await getApi();
  let result;
  if (scope === "platform") {
    result = await api.POST("/api/v1/platform/producers/{id}/account/", {
      params: { path: { id } },
    });
  } else {
    const workspace = await currentWorkspace();
    if (!workspace)
      return { status: "error", message: "Choisissez d'abord un espace." };
    result = await api.POST("/api/v1/producers/{id}/account/", {
      params: { header: { "X-Workspace": workspace }, path: { id } },
    });
  }
  const { data, error, response } = result;
  if (!response.ok || !data)
    return {
      status: "error",
      message:
        response.status === 403
          ? "Vous n'avez pas le droit d'ouvrir un compte producteur."
          : apiErrorMessage(error),
    };
  revalidatePath(
    scope === "platform" ? "/admin/producteurs" : `/producteurs/${id}`,
  );
  const label = (p: { agroid: string; local_name: string }) =>
    p.local_name ? `${p.local_name} (${p.agroid})` : p.agroid;
  return {
    status: "done",
    phone: data.phone,
    code: data.activation_code,
    granted: data.granted.map(label),
  };
}
