"use server";

/**
 * Campagnes de référence (lot 24E) : préparer (brouillon), publier, retirer. L'API revérifie le
 * rôle plateforme et chaque règle (dates dans l'ordre, itinéraires validés de la zone…).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

const UUID = /^[0-9a-f-]{36}$/;
const BASE = "/admin/campagnes-types";
const SEASONS = ["rainy", "cold_dry", "hot_dry", "other"] as const;

const text = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();

/** Retour à la liste avec les mêmes filtres et un message. */
function back(form: FormData, extra: Record<string, string>): never {
  const q = new URLSearchParams();
  for (const key of ["zone", "annee", "toutes"]) {
    const v = text(form, `f_${key}`);
    if (v) q.set(key, v);
  }
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  redirect(`${BASE}?${q}`);
}

export async function createReference(form: FormData) {
  const season = text(form, "season_type");
  const body: components["schemas"]["ReferenceCampaignRequest"] = {
    name: text(form, "name"),
    zone: text(form, "zone"),
    season_type: (SEASONS as readonly string[]).includes(season)
      ? (season as (typeof SEASONS)[number])
      : "rainy",
    year: Number(text(form, "year")),
    crops: form.getAll("crops").map(String),
    itineraries: form
      .getAll("itineraries")
      .map(String)
      .filter((v) => UUID.test(v)),
    start_date: text(form, "start_date"),
    sowing_start: text(form, "sowing_start"),
    sowing_end: text(form, "sowing_end"),
    end_date: text(form, "end_date"),
    notes: text(form, "notes"),
  };
  if (!body.name)
    back(form, {
      erreur: "Indiquez le nom de la campagne de référence.",
      nouvelle: "1",
    });
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/reference-campaigns/",
    { body },
  );
  if (!data) back(form, { erreur: apiErrorMessage(error), nouvelle: "1" });
  revalidatePath(BASE);
  back(form, {
    ok: `« ${data.name} » est enregistrée en brouillon. Publiez-la pour la proposer.`,
  });
}

export async function changeStatus(form: FormData) {
  const id = text(form, "id");
  const op = text(form, "op");
  if (!UUID.test(id) || (op !== "publish" && op !== "retire")) back(form, {});
  const api = await getApi();
  const path =
    op === "publish"
      ? "/api/v1/platform/reference-campaigns/{id}/publish/"
      : "/api/v1/platform/reference-campaigns/{id}/retire/";
  const { data, error } = await api.POST(path, { params: { path: { id } } });
  if (!data) back(form, { erreur: apiErrorMessage(error) });
  revalidatePath(BASE);
  back(form, {
    ok:
      op === "publish"
        ? `« ${data.name} » est publiée : elle est proposée aux organisations de la zone.`
        : `« ${data.name} » est retirée.`,
  });
}
