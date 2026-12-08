"use server";

/** Doses d'amendement et de fumure de fond (équipe PEST AI, lot 16b) ; l'API revérifie tout. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type DoseState = { status: "idle" | "error" | "done"; message?: string };
export type DoseInput = {
  id?: string;
  step_code: string;
  crop: string;
  zone: string;
  sector: string;
  product: string;
  dose_min: string;
  dose_max: string;
  unit: string;
  days_before_sowing: string;
  instructions: string;
  source: string;
};

const UUID = /^[0-9a-f-]{36}$/;
const PATH = "/connaissances/doses-sol";
const dec = (v: string) => {
  const t = v.trim().replace(",", ".");
  return Number.isFinite(Number(t)) && t !== ""
    ? String(Math.round(Number(t) * 100) / 100)
    : "";
};

function fail(status: number, error: unknown): DoseState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les doses sont tenues par l'équipe agronomique PEST AI."
        : apiErrorMessage(error),
  };
}

export async function saveSoilDose(input: DoseInput): Promise<DoseState> {
  const days = input.days_before_sowing.trim();
  const body = {
    step_code: input.step_code as "lime",
    crop: input.crop || null,
    zone: input.zone || null,
    sector: input.sector.slice(0, 16),
    product: input.product.trim().slice(0, 150),
    dose_min: dec(input.dose_min),
    dose_max: dec(input.dose_max),
    unit: input.unit as "t/ha",
    days_before_sowing: days === "" ? null : Math.trunc(Number(days)),
    instructions: input.instructions.trim().slice(0, 4000),
    source: input.source.trim().slice(0, 255),
  };
  const api = await getApi();
  const result =
    input.id && UUID.test(input.id)
      ? await api.PATCH("/api/v1/knowledge/soil-input-doses/{id}/", {
          params: { path: { id: input.id } },
          body,
        })
      : await api.POST("/api/v1/knowledge/soil-input-doses/", { body });
  if (!result.response.ok) return fail(result.response.status, result.error);
  revalidatePath(PATH);
  return { status: "done" };
}

export async function decideSoilDose(
  _prev: DoseState,
  form: FormData,
): Promise<DoseState> {
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!UUID.test(id) || !["validate", "retire"].includes(decision))
    return { status: "error", message: "Action impossible." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/knowledge/soil-input-doses/{id}/decide/",
    {
      params: { path: { id } },
      body: { decision: decision as "validate" | "retire" },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath(PATH);
  return { status: "done" };
}
