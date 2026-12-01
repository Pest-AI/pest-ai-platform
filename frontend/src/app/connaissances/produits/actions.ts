"use server";

/** Catalogue des produits homologués : ajout et modification (équipe PEST AI, l'API revérifie). */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ProductState =
  { status: "idle" | "done" } | { status: "error"; message: string };

const UUID = /^[0-9a-f-]{36}$/;
const text = (form: FormData, name: string, max = 250) =>
  String(form.get(name) ?? "")
    .trim()
    .slice(0, max);

function body(form: FormData) {
  const days = text(form, "pre_harvest_days", 4);
  const until = text(form, "valid_until", 10);
  return {
    name: text(form, "name", 150),
    active_ingredients: text(form, "active_ingredients"),
    formulation: text(form, "formulation", 60),
    registration_number: text(form, "registration_number", 60),
    registration_holder: text(form, "registration_holder", 150),
    distributor: text(form, "distributor", 150),
    dose: text(form, "dose", 200),
    pre_harvest_days: /^\d{1,3}$/.test(days) ? Number(days) : null,
    toxicity_class: text(form, "toxicity_class", 20),
    safety_note: text(form, "safety_note", 2000),
    valid_until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null,
    source: text(form, "source"),
    crops: form.getAll("crops").map(String),
    issues: form.getAll("issues").map(String),
    status: (text(form, "status", 10) === "withdrawn"
      ? "withdrawn"
      : "active") as "active" | "withdrawn",
  };
}

export async function saveProduct(
  _prev: ProductState,
  form: FormData,
): Promise<ProductState> {
  const id = text(form, "id", 36);
  const api = await getApi();
  const { error, response } = UUID.test(id)
    ? await api.PATCH("/api/v1/knowledge/products/{id}/", {
        params: { path: { id } },
        body: body(form),
      })
    : await api.POST("/api/v1/knowledge/products/", { body: body(form) });
  if (!response.ok) {
    return {
      status: "error",
      message:
        response.status === 403
          ? "Le catalogue est tenu par l'équipe PEST AI."
          : apiErrorMessage(error, "Enregistrement impossible."),
    };
  }
  revalidatePath("/connaissances/produits");
  return { status: "done" };
}
