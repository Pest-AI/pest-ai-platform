"use server";

/** Contrats PEST AI – coopérative (lot 21A). L'API revérifie le rôle plateforme. */
import { revalidatePath } from "next/cache";

import { limitsFrom } from "@/app/admin/offres/actions";
import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done" };

const UUID = /^[0-9a-f-]{36}$/;

export async function signContract(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const organization = String(form.get("organization") ?? "");
  const offer = String(form.get("offer") ?? "");
  const start = String(form.get("start_date") ?? "");
  const end = String(form.get("end_date") ?? "");
  if (!UUID.test(organization) || !UUID.test(offer))
    return { status: "error", message: "Choisissez l'offre." };
  if (!start) return { status: "error", message: "Indiquez la date de début." };
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/organizations/{id}/contracts/", {
    params: { path: { id: organization } },
    body: {
      offer,
      start_date: start,
      end_date: end || null,
      signed_on: String(form.get("signed_on") ?? "") || null,
      signatory: String(form.get("signatory") ?? "").trim(),
      notes: String(form.get("notes") ?? "").trim(),
      ...(await limitsFrom(form)),
    },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/contrats");
  return { status: "done" };
}

export async function cancelContract(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!UUID.test(id)) return { status: "error", message: "Contrat inconnu." };
  if (!reason)
    return { status: "error", message: "Indiquez la raison de l'annulation." };
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/contracts/{id}/cancel/", {
    params: { path: { id } },
    body: { reason },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/contrats");
  return { status: "done" };
}

export async function attachDocument(
  id: string,
  name: string,
  contentBase64: string,
): Promise<FormState> {
  if (!UUID.test(id)) return { status: "error", message: "Contrat inconnu." };
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/contracts/{id}/document/", {
    params: { path: { id } },
    body: { content_base64: contentBase64, name },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/contrats");
  return { status: "done" };
}

/** Modifier un contrat signé (avenant) : services, limites, dates ; inscrit à l'historique. */
export async function amendContract(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { status: "error", message: "Contrat inconnu." };
  const start = String(form.get("start_date") ?? "");
  if (!start) return { status: "error", message: "Indiquez la date de début." };
  const api = await getApi();
  const res = await api.PATCH("/api/v1/platform/contracts/{id}/", {
    params: { path: { id } },
    body: {
      start_date: start,
      end_date: String(form.get("end_date") ?? "") || null,
      note: String(form.get("note") ?? "").trim(),
      ...(await limitsFrom(form)),
    },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/contrats");
  revalidatePath("/admin/organisations");
  return { status: "done" };
}

/** Changer de formule à une date : nouvelle offre, limites et services ajustables. */
export async function changeOffer(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const offer = String(form.get("offer") ?? "");
  const effective = String(form.get("effective_date") ?? "");
  if (!UUID.test(id)) return { status: "error", message: "Contrat inconnu." };
  if (!UUID.test(offer))
    return { status: "error", message: "Choisissez la nouvelle formule." };
  if (!effective)
    return { status: "error", message: "Indiquez la date du changement." };
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/contracts/{id}/change-offer/", {
    params: { path: { id } },
    body: {
      offer,
      effective_date: effective,
      note: String(form.get("note") ?? "").trim(),
      ...(await limitsFrom(form)),
    },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/contrats");
  revalidatePath("/admin/organisations");
  return { status: "done" };
}
