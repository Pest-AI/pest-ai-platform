"use server";

/** Budget, coûts fixes et tarifs des modèles (console PEST AI). L'API revérifie les droits. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type CostState =
  { status: "idle" | "done" } | { status: "error"; message: string };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const text = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();
/** « 7,50 » ou « 7.50 » → « 7.50 » ; vide → "" (l'API refuse et explique). */
const amount = (form: FormData, name: string) =>
  text(form, name).replace(/\s/g, "").replace(",", ".");

async function done(response: Response, error: unknown): Promise<CostState> {
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/admin/couts");
  return { status: "done" };
}

export async function setBudget(
  _prev: CostState,
  form: FormData,
): Promise<CostState> {
  const month = text(form, "valid_from");
  if (!MONTH.test(month))
    return { status: "error", message: "Choisissez le premier mois concerné." };
  const rate = amount(form, "xof_per_usd");
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/budgets/", {
    body: {
      amount_usd: amount(form, "amount_usd"),
      valid_from: month,
      xof_per_usd: rate || null,
    },
  });
  return done(response, error);
}

export async function addFixedCost(
  _prev: CostState,
  form: FormData,
): Promise<CostState> {
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/fixed-costs/", {
    body: {
      label: text(form, "label").slice(0, 120),
      category: text(form, "category") as "hosting",
      amount_usd: amount(form, "amount_usd"),
      recurring: form.get("recurring") !== "once",
      start_month: text(form, "start_month"),
    },
  });
  return done(response, error);
}

export async function endFixedCost(
  _prev: CostState,
  form: FormData,
): Promise<CostState> {
  const id = text(form, "id");
  if (!/^[0-9a-f-]{36}$/.test(id))
    return { status: "error", message: "Coût introuvable." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/platform/fixed-costs/{id}/end/",
    {
      params: { path: { id } },
      body: { end_month: text(form, "end_month") },
    },
  );
  return done(response, error);
}

export async function addPrice(
  _prev: CostState,
  form: FormData,
): Promise<CostState> {
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/platform/ai-prices/", {
    body: {
      model: text(form, "model").slice(0, 80),
      input_usd_per_mtok: amount(form, "input_usd_per_mtok"),
      output_usd_per_mtok: amount(form, "output_usd_per_mtok"),
      valid_from: text(form, "valid_from"),
      note: text(form, "note").slice(0, 200),
    },
  });
  return done(response, error);
}
