"use server";

/** Rubrique Recherche : l'API revérifie les droits (proposer : tout agronome ; le reste : PEST AI). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type FormState = { status: "idle" | "error" | "done"; message?: string };

const UUID = /^[0-9a-f-]{36}$/;
const text = (form: FormData, name: string, max = 8000) =>
  String(form.get(name) ?? "")
    .trim()
    .slice(0, max);

function refused(status: number, error: unknown, fallback: string) {
  return status === 403 ? "Réservé à l'équipe agronomique PEST AI." : apiErrorMessage(error, fallback);
}

export async function proposeCase(_prev: FormState, form: FormData): Promise<FormState> {
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/research/cases/", {
    body: {
      title: text(form, "title", 160),
      crop: text(form, "crop", 32),
      zone: text(form, "zone", 32),
      description: text(form, "description"),
    },
  });
  if (!response.ok) return { status: "error", message: refused(response.status, error, "Proposition impossible.") };
  revalidatePath("/recherche/cas");
  return { status: "done", message: "Cas proposé : l'équipe PEST AI est prévenue." };
}

export async function decideCase(form: FormData): Promise<void> {
  const id = text(form, "id");
  const status = text(form, "status");
  if (!UUID.test(id) || (status !== "accepted" && status !== "rejected")) return;
  const api = await getApi();
  await api.POST("/api/v1/research/cases/{id}/decide/", {
    params: { path: { id } },
    body: { status, note: text(form, "note", 4000) },
  });
  revalidatePath("/recherche/cas");
}

export async function openDossier(_prev: FormState, form: FormData): Promise<FormState> {
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/research/dossiers/", {
    body: {
      title: text(form, "title", 160),
      question: text(form, "question"),
      crops: form.getAll("crops").map(String),
      zones: form.getAll("zones").map(String),
    },
  });
  if (!response.ok || !data) return { status: "error", message: refused(response.status, error, "Ouverture impossible.") };
  revalidatePath("/recherche/dossiers");
  redirect(`/recherche/dossiers/${data.id}`);
}

export async function addNote(_prev: FormState, form: FormData): Promise<FormState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Dossier introuvable." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/research/dossiers/{id}/notes/", {
    params: { path: { id } },
    body: { body: text(form, "body"), source: text(form, "source", 300) },
  });
  if (!response.ok) return { status: "error", message: refused(response.status, error, "Note impossible.") };
  revalidatePath(`/recherche/dossiers/${id}`);
  return { status: "done", message: `Note ajoutée à ${new Date().toLocaleTimeString("fr-FR")}.` };
}

export async function updateDossier(_prev: FormState, form: FormData): Promise<FormState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Dossier introuvable." };
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/research/dossiers/{id}/", {
    params: { path: { id } },
    body: { status: text(form, "status") as "open", summary: text(form, "summary", 20000) } as never,
  });
  if (!response.ok) return { status: "error", message: refused(response.status, error, "Enregistrement impossible.") };
  revalidatePath(`/recherche/dossiers/${id}`);
  return { status: "done", message: "Enregistré." };
}

/** Rattacher un diagnostic à un dossier de recherche (depuis la fiche du diagnostic). */
export async function attachToDossier(_prev: FormState, form: FormData): Promise<FormState> {
  const dossier = text(form, "dossier");
  const diagnostic = text(form, "diagnostic");
  if (!UUID.test(dossier) || !UUID.test(diagnostic)) return { status: "error", message: "Choisissez un dossier." };
  const api = await getApi();
  const { data } = await api.GET("/api/v1/research/dossiers/{id}/", { params: { path: { id: dossier } } });
  if (!data) return { status: "error", message: "Dossier introuvable." };
  const ids = data.diagnostics.map((d) => d.id);
  if (ids.includes(diagnostic)) return { status: "done", message: `Déjà dans « ${data.title} ».` };
  const { error, response } = await api.PATCH("/api/v1/research/dossiers/{id}/", {
    params: { path: { id: dossier } },
    body: { diagnostics: [...ids, diagnostic] } as never,
  });
  if (!response.ok) return { status: "error", message: refused(response.status, error, "Rattachement impossible.") };
  revalidatePath(`/recherche/dossiers/${dossier}`);
  return { status: "done", message: `Rattaché à « ${data.title} ».` };
}
