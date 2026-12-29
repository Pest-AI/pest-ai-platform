"use server";

/**
 * Actions serveur de la fiche parcelle. L'API revérifie l'espace, la permission
 * (parcels.validate_geometry) et l'état du contour.
 */
import { revalidatePath } from "next/cache";

import { actingWorkspace } from "@/lib/acting-workspace";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ReviewState = { status: "idle" | "error" | "done"; message?: string };

export async function reviewGeometry(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const workspace = await currentWorkspace();
  if (!workspace) return { status: "error", message: "Aucun espace de travail sélectionné." };
  const parcelId = String(form.get("parcel_id") ?? "");
  const geometryId = String(form.get("geometry_id") ?? "");
  const decision = form.get("decision") === "rejected" ? "rejected" : "valid";
  const note = String(form.get("note") ?? "").trim();
  if (decision === "rejected" && !note) {
    return { status: "error", message: "Expliquez pourquoi le contour est refusé." };
  }
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/parcels/{id}/geometries/{geometry_id}/review/", {
    params: { header: { "X-Workspace": workspace }, path: { id: parcelId, geometry_id: geometryId } },
    body: { decision, note },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath(`/parcelles/${parcelId}`);
  return { status: "done" };
}

export type SiteState = { status: "idle" | "error" | "done"; message?: string };

/** Rafraîchit la fiche de l'organisation, et celle de la console si elle a fait la correction. */
function refresh(parcelId: string, fromConsole: boolean) {
  revalidatePath(`/parcelles/${parcelId}`);
  if (fromConsole) revalidatePath(`/admin/parcelles/${parcelId}`);
}

const SITE_KEYS = [
  "water_regime",
  "water_source",
  "irrigation_method",
  "scheme_type",
  "pump_access",
  "water_availability",
  "soil_local_type",
  "soil_texture",
  "salinity",
  "flooding",
  "slope",
  "perceived_fertility",
  "road_access",
  "scheme_name",
  "other_detail",
  "notes",
  "evidence",
] as const;

/** Nouvelle version du profil de site (sol, eau, accès) ; la précédente reste dans l'historique. */
export async function recordSite(_prev: SiteState, form: FormData): Promise<SiteState> {
  const acting = await actingWorkspace(form);
  if (!acting) return { status: "error", message: "Aucun espace de travail sélectionné." };
  const { workspace } = acting;
  const parcelId = String(form.get("parcel_id") ?? "");
  const body: Record<string, unknown> = {};
  for (const key of SITE_KEYS) {
    const value = String(form.get(key) ?? "").trim();
    if (value) body[key] = value;
  }
  const distance = String(form.get("distance_to_village_km") ?? "").trim().replace(",", ".");
  if (distance) {
    const n = Number(distance);
    if (!Number.isFinite(n) || n < 0 || n > 500) return { status: "error", message: "Distance invalide (0 à 500 km)." };
    body.distance_to_village_km = n.toFixed(1);
  }
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/parcels/{id}/site/", {
    params: { header: { "X-Workspace": workspace }, path: { id: parcelId } },
    // Valeurs issues des listes de l'API, revérifiées par le serveur.
    body: body as never,
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(parcelId, acting.console);
  return { status: "done" };
}

/** Commune de la parcelle (lot 4) : choisie dans le référentiel des communes. */
export async function setCommune(_prev: SiteState, form: FormData): Promise<SiteState> {
  const acting = await actingWorkspace(form);
  if (!acting) return { status: "error", message: "Aucun espace de travail sélectionné." };
  const { workspace } = acting;
  const parcelId = String(form.get("parcel_id") ?? "");
  const code = String(form.get("commune") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/.test(parcelId) || (code && !/^[a-z0-9-]{1,60}$/.test(code)))
    return { status: "error", message: "Choix invalide." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/parcels/{id}/commune/", {
    params: { header: { "X-Workspace": workspace }, path: { id: parcelId } },
    body: { commune: code || null },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(parcelId, acting.console);
  return { status: "done" };
}

/** Nom local de la parcelle (« champ du marigot ») : modifiable par l'organisation qui l'a enregistrée. */
export async function renameParcel(_prev: SiteState, form: FormData): Promise<SiteState> {
  const acting = await actingWorkspace(form);
  if (!acting) return { status: "error", message: "Aucun espace de travail sélectionné." };
  const { workspace } = acting;
  const parcelId = String(form.get("parcel_id") ?? "");
  const name = String(form.get("local_name") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/.test(parcelId)) return { status: "error", message: "Parcelle invalide." };
  if (name.length > 150) return { status: "error", message: "Nom trop long (150 caractères au plus)." };
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/parcels/{id}/", {
    params: { header: { "X-Workspace": workspace }, path: { id: parcelId } },
    body: { local_name: name },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refresh(parcelId, acting.console);
  return { status: "done" };
}

/**
 * Lot 46 : mesure du sol saisie depuis le Web OS (kit, laboratoire ou capteur), comme l'agent
 * depuis l'app terrain. Elle alimente le bilan de sol et ses recommandations.
 */
export async function recordSoilTest(_prev: SiteState, form: FormData): Promise<SiteState> {
  const workspace = await currentWorkspace();
  if (!workspace) return { status: "error", message: "Aucun espace de travail sélectionné." };
  const parcelId = String(form.get("parcel_id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(parcelId)) return { status: "error", message: "Parcelle invalide." };
  const values: Record<string, string> = {};
  for (const [key, raw] of form.entries()) {
    if (!key.startsWith("v_")) continue;
    const value = String(raw).trim().replace(",", ".");
    if (!value) continue;
    if (!Number.isFinite(Number(value))) return { status: "error", message: "Valeur non numérique." };
    values[key.slice(2)] = value;
  }
  if (!Object.keys(values).length) return { status: "error", message: "Saisissez au moins une valeur." };
  const method = String(form.get("method") ?? "field_kit");
  const depth = String(form.get("depth_cm") ?? "").trim();
  const measuredOn = String(form.get("measured_on") ?? "").trim();
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/parcels/{id}/soil-tests/", {
    params: { header: { "X-Workspace": workspace }, path: { id: parcelId } },
    body: {
      values,
      method,
      ...(depth ? { depth_cm: Number(depth) } : {}),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(measuredOn) ? { measured_at: `${measuredOn}T09:00:00Z` } : {}),
      device_model: String(form.get("device_model") ?? "").trim(),
    } as never,
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath(`/parcelles/${parcelId}`);
  return { status: "done" };
}
