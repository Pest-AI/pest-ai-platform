"use server";

/**
 * Itinéraires techniques de la base de connaissances (équipe PEST AI ; l'API revérifie les
 * droits et les règles : brouillon seul modifiable, jamais de produit phytosanitaire).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ItineraryState =
  | { status: "idle" | "done"; message?: string }
  | { status: "error"; message: string };

const UUID = /^[0-9a-f-]{36}$/;
const text = (form: FormData, name: string, max = 255) =>
  String(form.get(name) ?? "")
    .trim()
    .slice(0, max);
type Season = "" | "rainy" | "cold_dry" | "hot_dry" | "other";
type Kind =
  | "land_preparation"
  | "nursery"
  | "sowing"
  | "transplanting"
  | "irrigation"
  | "fertilization"
  | "weeding"
  | "scouting"
  | "phytosanitary"
  | "harvest"
  | "other";

function failure(
  status: number,
  error: unknown,
  fallback: string,
): ItineraryState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les itinéraires sont tenus par l'équipe agronomique PEST AI."
        : apiErrorMessage(error, fallback),
  };
}

function header(form: FormData) {
  return {
    name: text(form, "name", 150),
    crop: text(form, "crop", 32),
    zone: text(form, "zone", 32) || null,
    season_type: text(form, "season_type", 32) as Season,
    summary: text(form, "summary", 4000),
    source: text(form, "source"),
  };
}

export async function createItinerary(
  _prev: ItineraryState,
  form: FormData,
): Promise<ItineraryState> {
  const api = await getApi();
  const { data, error, response } = await api.POST(
    "/api/v1/knowledge/itineraries/",
    {
      body: { ...header(form), steps: [] },
    },
  );
  if (!response.ok || !data)
    return failure(response.status, error, "Création impossible.");
  revalidatePath("/connaissances/itineraires");
  redirect(`/connaissances/itineraires/${data.id}`);
}

export async function saveHeader(
  _prev: ItineraryState,
  form: FormData,
): Promise<ItineraryState> {
  const id = text(form, "id", 36);
  if (!UUID.test(id))
    return { status: "error", message: "Itinéraire introuvable." };
  const api = await getApi();
  const { error, response } = await api.PATCH(
    "/api/v1/knowledge/itineraries/{id}/",
    {
      params: { path: { id } },
      body: header(form),
    },
  );
  if (!response.ok)
    return failure(response.status, error, "Enregistrement impossible.");
  revalidatePath(`/connaissances/itineraires/${id}`);
  return { status: "done" };
}

export type StepInput = {
  title: string;
  instructions: string;
  kind: string;
  anchor: string;
  day_offset: number;
  window_days: number;
  is_key: boolean;
  watch: boolean;
  inputs: string;
};

export async function saveSteps(
  id: string,
  steps: StepInput[],
): Promise<ItineraryState> {
  if (!UUID.test(id))
    return { status: "error", message: "Itinéraire introuvable." };
  const api = await getApi();
  const { error, response } = await api.PATCH(
    "/api/v1/knowledge/itineraries/{id}/",
    {
      params: { path: { id } },
      body: {
        steps: steps.slice(0, 60).map((s) => ({
          title: s.title.trim().slice(0, 150),
          instructions: s.instructions.trim().slice(0, 4000),
          kind: s.kind as Kind,
          anchor: (s.anchor === "transplanting"
            ? "transplanting"
            : "sowing") as "sowing" | "transplanting",
          day_offset: Math.trunc(s.day_offset),
          window_days: Math.trunc(s.window_days),
          is_key: Boolean(s.is_key),
          watch: Boolean(s.watch),
          inputs: s.inputs.trim().slice(0, 255),
        })),
      },
    },
  );
  if (!response.ok)
    return failure(response.status, error, "Enregistrement impossible.");
  revalidatePath(`/connaissances/itineraires/${id}`);
  revalidatePath("/connaissances/itineraires");
  return { status: "done", message: "Étapes enregistrées." };
}

export async function decide(
  _prev: ItineraryState,
  form: FormData,
): Promise<ItineraryState> {
  const id = text(form, "id", 36);
  const what = text(form, "decision", 20);
  if (!UUID.test(id))
    return { status: "error", message: "Itinéraire introuvable." };
  const api = await getApi();
  const path = { params: { path: { id } } };
  const result =
    what === "validate"
      ? await api.POST("/api/v1/knowledge/itineraries/{id}/validate/", path)
      : what === "retire"
        ? await api.POST("/api/v1/knowledge/itineraries/{id}/retire/", path)
        : what === "new-version"
          ? await api.POST(
              "/api/v1/knowledge/itineraries/{id}/new-version/",
              path,
            )
          : null;
  if (!result) return { status: "error", message: "Action inconnue." };
  if (!result.response.ok)
    return failure(result.response.status, result.error, "Action impossible.");
  revalidatePath("/connaissances/itineraires");
  revalidatePath(`/connaissances/itineraires/${id}`);
  if (what === "new-version" && result.data)
    redirect(`/connaissances/itineraires/${result.data.id}`);
  return { status: "done" };
}
