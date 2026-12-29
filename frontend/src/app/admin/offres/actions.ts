"use server";

/** Offres PEST AI (lot 21A) : catalogue saisi par la console, jamais inventé dans le code. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done" };

type Service = components["schemas"]["ServicesEnum"];
type Billing =
  components["schemas"]["PatchedOfferWriteRequest"]["billing_period"];

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "")
    .replace(/\s/g, "")
    .replace(",", ".");
  return s === "" ? null : Number(s);
};

const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12);

/** Champs communs à l'offre et au contrat (vide = sans limite). */
export async function limitsFrom(form: FormData) {
  return {
    duration_seasons: num(form.get("duration_seasons")),
    max_producers: num(form.get("max_producers")),
    max_agents: num(form.get("max_agents")),
    max_hectares: (() => {
      const n = num(form.get("max_hectares"));
      return n === null ? null : n.toFixed(2);
    })(),
    coop_can_add_producers: form.get("coop_can_add_producers") === "on",
    services: form.getAll("services").map(String) as Service[],
    price_fcfa: num(form.get("price_fcfa")),
    billing_period: String(form.get("billing_period") ?? "") as Billing,
  };
}

export async function saveOffer(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { status: "error", message: "Donnez un nom à l'offre." };
  const code =
    String(form.get("code") ?? "").trim() ||
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const body = {
    name,
    code,
    description: String(form.get("description") ?? "").trim(),
    ...(await limitsFrom(form)),
    // Lot 49 : présentation sur le site.
    brand: String(form.get("brand") ?? "").trim().slice(0, 40),
    audience: String(form.get("audience") ?? "").trim().slice(0, 200),
    pitch: String(form.get("pitch") ?? "").trim().slice(0, 600),
    outcomes: lines(form.get("outcomes")),
    features: lines(form.get("features")),
    terms: lines(form.get("terms"))
      .map((line) => {
        const at = line.indexOf(":");
        return at > 0 ? [line.slice(0, at).trim(), line.slice(at + 1).trim()] : null;
      })
      .filter((t): t is string[] => Boolean(t && t[0] && t[1]))
      .slice(0, 8),
    highlight: String(form.get("highlight") ?? "").trim().slice(0, 80),
    is_available: form.get("is_available") === "on",
    on_website: form.get("on_website") === "on",
    sort_order: Math.min(999, Math.max(0, Math.trunc(num(form.get("sort_order")) ?? 100))),
  };
  const api = await getApi();
  const res = id
    ? await api.PATCH("/api/v1/platform/offers/{id}/", {
        params: { path: { id } },
        body,
      })
    : await api.POST("/api/v1/platform/offers/", { body });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/offres");
  return { status: "done" };
}

export async function retireOffer(id: string): Promise<FormState> {
  const api = await getApi();
  const res = await api.POST("/api/v1/platform/offers/{id}/retire/", {
    params: { path: { id } },
  });
  if (!res.response.ok)
    return { status: "error", message: apiErrorMessage(res.error) };
  revalidatePath("/admin/offres");
  return { status: "done" };
}
