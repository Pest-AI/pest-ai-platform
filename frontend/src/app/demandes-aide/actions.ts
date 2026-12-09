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

/** Lot 20E : confirmer (quantité pesée corrigeable) ou refuser une déclaration du producteur. */
export async function decideDeclaration(
  _prev: HandleState,
  form: FormData,
): Promise<HandleState> {
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 500);
  const kg = String(form.get("quantity_kg") ?? "").replace(/[^\d.]/g, "");
  if (!UUID.test(id))
    return { status: "error", message: "Déclaration inconnue." };
  if (decision !== "confirm" && decision !== "reject")
    return { status: "error", message: "Choix inconnu." };
  if (decision === "reject" && !note)
    return { status: "error", message: "Dites au producteur pourquoi." };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/producer-declarations/{id}/decide/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
      body:
        decision === "confirm"
          ? { decision, ...(kg ? { quantity_kg: kg } : {}) }
          : { decision, note },
    },
  );
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/demandes-aide");
  return { status: "done" };
}
