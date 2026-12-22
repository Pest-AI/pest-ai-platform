"use server";

/** Programmes d'ONG (lot 28A) : actions de la console. L'API revérifie le rôle plateforme. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ProgramFormState =
  | { status: "idle" }
  | { status: "error"; message: string; values: Record<string, string> }
  | { status: "done"; name: string };

const FIELDS = ["name", "zone", "description", "start_date", "end_date"];

function refresh(organizationId: string) {
  revalidatePath(`/admin/organisations/${organizationId}`);
}

/** Crée un programme porté par l'organisation. */
export async function createProgram(
  _prev: ProgramFormState,
  form: FormData,
): Promise<ProgramFormState> {
  const v = Object.fromEntries(
    FIELDS.map((k) => [k, String(form.get(k) ?? "").trim()]),
  );
  const organization = String(form.get("organization_id") ?? "");
  if (!v.name || !v.start_date)
    return {
      status: "error",
      message: "Indiquez le nom du programme et sa date de début.",
      values: v,
    };
  const api = await getApi();
  const { data, error } = await api.POST("/api/v1/platform/programs/", {
    body: {
      organization,
      name: v.name,
      zone: v.zone ?? "",
      description: v.description ?? "",
      start_date: v.start_date,
      end_date: v.end_date || null,
    },
  });
  if (!data)
    return { status: "error", message: apiErrorMessage(error), values: v };
  refresh(organization);
  return { status: "done", name: data.name };
}

export type SimpleState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done" };

/** Inscrit une coopérative au programme (partage agrégé au départ). */
export async function enrolCooperative(
  _prev: SimpleState,
  form: FormData,
): Promise<SimpleState> {
  const program = String(form.get("program_id") ?? "");
  const cooperative = String(form.get("cooperative") ?? "");
  if (!cooperative)
    return { status: "error", message: "Choisissez une coopérative." };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/programs/{id}/participants/",
    {
      params: { path: { id: program } },
      body: { organization: cooperative },
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(String(form.get("organization_id") ?? ""));
  return { status: "done" };
}

/** Retire une coopérative du programme (la participation reste dans l'historique). */
export async function withdrawCooperative(form: FormData): Promise<void> {
  const api = await getApi();
  await api.POST(
    "/api/v1/platform/programs/{id}/participants/{participation_pk}/withdraw/",
    {
      params: {
        path: {
          id: String(form.get("program_id") ?? ""),
          participation_pk: String(form.get("participation_id") ?? ""),
        },
      },
    },
  );
  refresh(String(form.get("organization_id") ?? ""));
}

/** Clôture le programme : plus d'inscription possible. */
export async function closeProgram(form: FormData): Promise<void> {
  const api = await getApi();
  await api.POST("/api/v1/platform/programs/{id}/close/", {
    params: { path: { id: String(form.get("program_id") ?? "") } },
  });
  refresh(String(form.get("organization_id") ?? ""));
}
