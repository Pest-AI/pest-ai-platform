"use server";

/** Lot 32 : variétés (équipe PEST AI) ; l'API revérifie les droits (lot 30B) et les doublons. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type VarietyState = { status: "idle" | "error" | "done"; message?: string };

const UUID = /^[0-9a-f-]{36}$/;
const CROPS = ["rice", "maize", "chili", "onion", "tomato"];
const text = (form: FormData, key: string, max: number) =>
  String(form.get(key) ?? "").trim().slice(0, max);
const days = (form: FormData, key: string) => {
  const raw = text(form, key, 4);
  if (!raw) return null;
  const n = Math.trunc(Number(raw));
  return Number.isFinite(n) ? n : null;
};

function fail(status: number, error: unknown): VarietyState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les variétés sont tenues par l'équipe agronomique PEST AI ; seul un agronome principal valide."
        : apiErrorMessage(error),
  };
}

export async function saveVariety(_prev: VarietyState, form: FormData): Promise<VarietyState> {
  const id = text(form, "id", 36);
  const crop = text(form, "crop", 16);
  const body = {
    name: text(form, "name", 100),
    code: text(form, "code", 32),
    cycle_days_min: days(form, "cycle_days_min"),
    cycle_days_max: days(form, "cycle_days_max"),
    traits: text(form, "traits", 2000),
    source: text(form, "source", 255),
    source_url: text(form, "source_url", 500),
  };
  if (!body.name) return { status: "error", message: "Donnez le nom de la variété." };
  const api = await getApi();
  let result;
  if (id) {
    if (!UUID.test(id)) return { status: "error", message: "Variété introuvable." };
    result = await api.PATCH("/api/v1/knowledge/varieties/{id}/", {
      params: { path: { id } },
      body,
    });
  } else {
    if (!CROPS.includes(crop)) return { status: "error", message: "Choisissez la culture." };
    result = await api.POST("/api/v1/knowledge/varieties/", { body: { ...body, crop } });
  }
  if (!result.response.ok) return fail(result.response.status, result.error);
  revalidatePath("/connaissances/varietes");
  redirect(`/connaissances/varietes?culture=${result.data?.crop.code ?? crop}&enregistree=1`);
}

export async function decideVariety(_prev: VarietyState, form: FormData): Promise<VarietyState> {
  const id = text(form, "id", 36);
  const decision = text(form, "decision", 10);
  if (!UUID.test(id) || !["validate", "retire", "restore"].includes(decision))
    return { status: "error", message: "Action impossible." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/knowledge/varieties/{id}/decide/", {
    params: { path: { id } },
    body: { decision: decision as "validate" | "retire" | "restore" },
  });
  if (!response.ok) return fail(response.status, error);
  revalidatePath("/connaissances/varietes");
  return { status: "done" };
}
