"use server";

/**
 * Rédaction des ressources du site (lot Ressources). Tout passe par le serveur Next.js
 * (ADR-0008) ; l'API revérifie que la personne est super-admin ou rédacteur.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { components } from "@/lib/api/schema";
import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { isKind } from "@/lib/site-resources";

type WriteBody = components["schemas"]["ResourceWriteRequest"];
type Detail = components["schemas"]["ResourceDetail"];

export type SaveResult =
  | { ok: true; resource: Detail; created: boolean }
  | { ok: false; message: string };

const UUID = /^[0-9a-f-]{36}$/;

function refresh(id?: string) {
  revalidatePath("/admin/ressources");
  if (id) revalidatePath(`/admin/ressources/${id}`);
}

/** Enregistre la ressource (création si `id` est vide). `published_at` : null = brouillon. */
export async function saveResource(id: string | null, body: WriteBody): Promise<SaveResult> {
  const api = await getApi();
  if (!id) {
    if (!isKind(body.kind)) return { ok: false, message: "Type de ressource inconnu." };
    const { data, error, response } = await api.POST("/api/v1/editorial/resources/", { body });
    if (!response.ok || !data) return { ok: false, message: messageFor(response.status, error) };
    refresh(data.id);
    return { ok: true, resource: data, created: true };
  }
  if (!UUID.test(id)) return { ok: false, message: "Ressource introuvable." };
  const rest: WriteBody = { ...body };
  delete rest.kind; // le type ne change pas après la création
  const { data, error, response } = await api.PATCH("/api/v1/editorial/resources/{id}/", {
    params: { path: { id } },
    body: rest,
  });
  if (!response.ok || !data) return { ok: false, message: messageFor(response.status, error) };
  refresh(id);
  return { ok: true, resource: data, created: false };
}

export async function uploadCover(id: string, form: FormData): Promise<SaveResult> {
  if (!UUID.test(id)) return { ok: false, message: "Enregistrez d'abord la ressource." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: "Choisissez une image." };
  if (file.size > 5 * 1024 * 1024)
    return { ok: false, message: "Image trop lourde : 5 Mo au plus." };
  const body = new FormData();
  body.append("file", file, file.name);
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/editorial/resources/{id}/cover/", {
    params: { path: { id } },
    body: body as unknown as components["schemas"]["CoverUploadRequest"],
    bodySerializer: (b) => b as unknown as FormData,
  });
  if (!response.ok || !data) return { ok: false, message: messageFor(response.status, error) };
  refresh(id);
  return { ok: true, resource: data, created: false };
}

export async function removeCover(id: string): Promise<SaveResult> {
  if (!UUID.test(id)) return { ok: false, message: "Ressource introuvable." };
  const api = await getApi();
  const { data, error, response } = await api.DELETE("/api/v1/editorial/resources/{id}/cover/", {
    params: { path: { id } },
  });
  if (!response.ok || !data) return { ok: false, message: messageFor(response.status, error) };
  refresh(id);
  return { ok: true, resource: data, created: false };
}

export async function deleteDraft(id: string): Promise<{ ok: false; message: string }> {
  if (!UUID.test(id)) return { ok: false, message: "Ressource introuvable." };
  const api = await getApi();
  const { error, response } = await api.DELETE("/api/v1/editorial/resources/{id}/", {
    params: { path: { id } },
  });
  if (!response.ok) return { ok: false, message: messageFor(response.status, error) };
  refresh();
  redirect("/admin/ressources?supprimee=1");
}

function messageFor(status: number, error: unknown) {
  if (status === 403) return "Réservé aux rédacteurs du site.";
  if (status === 404) return "Ressource introuvable.";
  return apiErrorMessage(error, "L'enregistrement n'a pas abouti. Réessayez.");
}
