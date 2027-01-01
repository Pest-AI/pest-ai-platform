"use server";

/** Cocher une étape de l'itinéraire depuis le Web OS ; l'API revérifie droits et dates. */
import { revalidatePath } from "next/cache";

import { actingWorkspace } from "@/lib/acting-workspace";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type StepFormState = {
  status: "idle" | "error" | "done";
  message?: string;
};

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();

async function context() {
  const workspace = await currentWorkspace();
  if (!workspace) return null;
  return { api: await getApi(), header: { "X-Workspace": workspace } };
}

function fail(status: number, error: unknown): StepFormState {
  return {
    status: "error",
    message:
      status === 403
        ? "Votre rôle ne permet pas de cocher les étapes."
        : apiErrorMessage(error),
  };
}

export async function checkStep(
  _prev: StepFormState,
  form: FormData,
): Promise<StepFormState> {
  const ctx = await context();
  const id = text(form, "cycle_id");
  const step = text(form, "step");
  const status = text(form, "status");
  if (!ctx || !UUID.test(id) || !UUID.test(step))
    return { status: "error", message: "Étape introuvable." };
  if (!["done", "skipped", "undone"].includes(status))
    return { status: "error", message: "Choix inconnu." };
  const date = text(form, "done_on");
  const { error, response } = await ctx.api.POST(
    "/api/v1/crop-cycles/{id}/itinerary/checks/",
    {
      params: { header: ctx.header, path: { id } },
      headers: { "X-Client": "web-os" },
      body: {
        step,
        status: status as "done" | "skipped" | "undone",
        done_on: status === "done" && DATE.test(date) ? date : null,
        note: text(form, "note").slice(0, 500),
        // L'état de la culture n'est exigé que depuis l'app terrain.
        condition: "",
      },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath(`/cycles/${id}`);
  return { status: "done" };
}

export async function chooseItinerary(
  _prev: StepFormState,
  form: FormData,
): Promise<StepFormState> {
  // Lot 46, ADR-0011 : la console choisit l'itinéraire dans l'espace de la coopérative.
  const acting = await actingWorkspace(form);
  const ctx = acting
    ? { api: await getApi(), header: { "X-Workspace": acting.workspace } }
    : null;
  const id = text(form, "cycle_id");
  const itinerary = text(form, "itinerary");
  if (!ctx || !UUID.test(id) || !UUID.test(itinerary))
    return { status: "error", message: "Choix impossible." };
  const { error, response } = await ctx.api.POST(
    "/api/v1/crop-cycles/{id}/itinerary/choose/",
    {
      params: { header: ctx.header, path: { id } },
      body: { itinerary },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath(`/cycles/${id}`);
  const parcel = text(form, "parcel_id");
  if (acting?.console && UUID.test(parcel)) revalidatePath(`/admin/parcelles/${parcel}`);
  return { status: "done" };
}
