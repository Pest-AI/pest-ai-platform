"use server";

/** Seuils de sol (équipe PEST AI, lot 16) ; l'API revérifie droits, ordre des bornes et source. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ThresholdState = {
  status: "idle" | "error" | "done";
  message?: string;
};
export type ThresholdInput = {
  id?: string;
  parameter: string;
  crop: string;
  zone: string;
  sector: string;
  alert_low: string;
  ideal_min: string;
  ideal_max: string;
  alert_high: string;
  source: string;
  notes: string;
};

const UUID = /^[0-9a-f-]{36}$/;
const PATH = "/connaissances/seuils-sol";
const dec = (v: string) => {
  const t = v.trim().replace(",", ".");
  return t === "" || !Number.isFinite(Number(t))
    ? null
    : String(Math.round(Number(t) * 100) / 100);
};

function fail(status: number, error: unknown): ThresholdState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les seuils de sol sont tenus par l'équipe agronomique PEST AI."
        : apiErrorMessage(error),
  };
}

export async function saveSoilThreshold(
  input: ThresholdInput,
): Promise<ThresholdState> {
  const body = {
    parameter: input.parameter.slice(0, 32) as "ph",
    crop: input.crop || null,
    zone: input.zone || null,
    sector: input.sector.slice(0, 16),
    alert_low: dec(input.alert_low),
    ideal_min: dec(input.ideal_min),
    ideal_max: dec(input.ideal_max),
    alert_high: dec(input.alert_high),
    source: input.source.trim().slice(0, 255),
    notes: input.notes.trim().slice(0, 4000),
  };
  const api = await getApi();
  const result =
    input.id && UUID.test(input.id)
      ? await api.PATCH("/api/v1/knowledge/soil-thresholds/{id}/", {
          params: { path: { id: input.id } },
          body,
        })
      : await api.POST("/api/v1/knowledge/soil-thresholds/", { body });
  if (!result.response.ok) return fail(result.response.status, result.error);
  revalidatePath(PATH);
  return { status: "done" };
}

export async function decideSoilThreshold(
  _prev: ThresholdState,
  form: FormData,
): Promise<ThresholdState> {
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!UUID.test(id) || !["validate", "retire"].includes(decision))
    return { status: "error", message: "Action impossible." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/knowledge/soil-thresholds/{id}/decide/",
    {
      params: { path: { id } },
      body: { decision: decision as "validate" | "retire" },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath(PATH);
  return { status: "done" };
}
