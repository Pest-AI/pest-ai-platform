"use server";

/**
 * Actions du répertoire des coopératives (lot 29). Tout passe par le serveur Next.js
 * (ADR-0008) ; l'API revérifie la permission de la console.
 */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { apiErrorMessage } from "@/lib/api/errors";
import { toInternationalPhone } from "@/lib/phone";

const UUID = /^[0-9a-f-]{36}$/;
const BASE = "/admin/repertoire";

export type ActionState = { status: "idle" | "error" | "done"; message?: string };
type StageKey = components["schemas"]["ProspectStageEnum"];

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

function refresh(id?: string) {
  revalidatePath(BASE);
  if (id) revalidatePath(`${BASE}/${id}`);
}

/** Change l'étape d'une fiche (Kanban, boutons de la fiche). */
export async function moveStage(id: string, stage: StageKey, note = ""): Promise<ActionState> {
  if (!UUID.test(id)) return { status: "error", message: "Fiche introuvable." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/prospects/{id}/stage/", {
    params: { path: { id } },
    body: { stage, note },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(id);
  return { status: "done" };
}

export async function moveStageForm(_prev: ActionState, form: FormData): Promise<ActionState> {
  return moveStage(text(form, "id"), text(form, "stage") as StageKey, text(form, "note"));
}

/** Note un appel, une visite, une réunion ou une simple note. */
export async function recordActivity(_prev: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Fiche introuvable." };
  const body = text(form, "body");
  if (!body) return { status: "error", message: "Écrivez ce qui s'est dit." };
  const day = text(form, "date");
  const kind = text(form, "kind") as components["schemas"]["ProspectActivityWriteKindEnum"];
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/prospects/{id}/activities/", {
    params: { path: { id } },
    body: {
      kind,
      body,
      // Une date passée est notée à midi, heure de Dakar ; aujourd'hui : maintenant.
      occurred_at: day && day !== new Date().toISOString().slice(0, 10) ? `${day}T12:00:00Z` : null,
    },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(id);
  return { status: "done", message: "Échange noté." };
}

/** Suivi : responsable, prochaine action, ne plus appeler. */
export async function saveFollowUp(_prev: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Fiche introuvable." };
  const owner = text(form, "owner");
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/platform/prospects/{id}/", {
    params: { path: { id } },
    body: {
      owner: UUID.test(owner) ? owner : null,
      next_action: text(form, "next_action"),
      next_action_on: text(form, "next_action_on") || null,
      do_not_contact: form.get("do_not_contact") === "on",
    },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(id);
  return { status: "done", message: "Suivi enregistré." };
}

/** Coordonnées et informations de la coopérative. */
export async function saveDetails(_prev: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Fiche introuvable." };
  const name = text(form, "name");
  if (!name) return { status: "error", message: "Indiquez le nom de la coopérative." };
  const phone = text(form, "phone");
  const members = text(form, "members_count");
  const capital = text(form, "capital_fcfa").replace(/\D/g, "");
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/platform/prospects/{id}/", {
    params: { path: { id } },
    body: {
      name,
      sector: text(form, "sector") as components["schemas"]["ProspectSectorEnum"],
      president_name: text(form, "president_name"),
      president_sex: text(form, "president_sex") as "F" | "M" | "",
      phone: phone ? toInternationalPhone(phone, "SN") : "",
      commune_name: text(form, "commune_name"),
      department_name: text(form, "department_name"),
      address: text(form, "address"),
      members_count: members ? Number(members) : null,
      capital_fcfa: capital ? Number(capital) : null,
    },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(id);
  return { status: "done", message: "Fiche enregistrée." };
}

export type ImportReport = components["schemas"]["ProspectImportReport"];
export type ImportState = {
  status: "idle" | "error" | "preview" | "done";
  message?: string;
  report?: ImportReport;
};

/** Aperçu (confirm=false) ou création (confirm=true) depuis un classeur Excel. */
export async function importRegistry(_prev: ImportState, form: FormData): Promise<ImportState> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { status: "error", message: "Choisissez le fichier Excel du registre." };
  if (!/\.xlsx?m?$/i.test(file.name))
    return { status: "error", message: "Envoyez un classeur Excel (.xlsx)." };
  if (file.size > 5 * 1024 * 1024) return { status: "error", message: "Fichier trop lourd : 5 Mo au plus." };
  const source = text(form, "source");
  if (!source) return { status: "error", message: "Indiquez d'où vient le fichier." };
  const confirm = form.get("confirm") === "true";
  const body = new FormData();
  body.append("file", file, file.name);
  body.append("source", source);
  body.append("confirm", confirm ? "true" : "false");
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/platform/prospects/import/", {
    body: body as unknown as components["schemas"]["ProspectImportUploadRequest"],
    bodySerializer: (b) => b as unknown as FormData,
  });
  if (!response.ok || !data) {
    if (response.status === 403) return { status: "error", message: "Réservé à l'équipe PEST AI." };
    return { status: "error", message: apiErrorMessage(error, "Le fichier n'a pas pu être lu.") };
  }
  if (confirm) refresh();
  return { status: confirm ? "done" : "preview", report: data };
}
