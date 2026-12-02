"use server";

/** Ouverture du compte d'un producteur (lot 7) ; l'API revérifie droits et numéro. */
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
      pending: string[];
    };

const UUID = /^[0-9a-f-]{36}$/;

export async function openProducerAccount(id: string): Promise<AccountResult> {
  if (!UUID.test(id))
    return { status: "error", message: "Producteur inconnu." };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { data, error, response } = await api.POST(
    "/api/v1/producers/{id}/account/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
    },
  );
  if (!response.ok || !data)
    return {
      status: "error",
      message:
        response.status === 403
          ? "Vous n'avez pas le droit d'ouvrir un compte producteur."
          : apiErrorMessage(error),
    };
  revalidatePath(`/producteurs/${id}`);
  const label = (p: { agroid: string; local_name: string }) =>
    p.local_name ? `${p.local_name} (${p.agroid})` : p.agroid;
  return {
    status: "done",
    phone: data.phone,
    code: data.activation_code,
    granted: data.granted.map(label),
    pending: data.pending.map(label),
  };
}
