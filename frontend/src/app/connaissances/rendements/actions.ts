"use server";

/** Rendements de référence (équipe PEST AI) ; l'API revérifie droits, fourchette et source. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type YieldState = {
  status: "idle" | "error" | "done";
  message?: string;
};
export type YieldInput = {
  id?: string;
  crop: string;
  /** ADR-0012 : variété (vide : toutes les variétés de la culture). */
  variety: string;
  zone: string;
  sector: string;
  season_type: string;
  water_regime: string;
  low_t_ha: number;
  typical_t_ha: number;
  high_t_ha: number;
  late_sowing_loss_pct: number | null;
  severe_problem_loss_pct: number | null;
  source: string;
  notes: string;
};

const UUID = /^[0-9a-f-]{36}$/;
const t = (n: number) => String(Math.round(Number(n) * 100) / 100);
const pct = (n: number | null) =>
  n === null || !Number.isFinite(n) ? null : Math.trunc(n);

function fail(status: number, error: unknown): YieldState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les rendements de référence sont tenus par l'équipe agronomique PEST AI."
        : apiErrorMessage(error),
  };
}

export async function saveReferenceYield(
  input: YieldInput,
): Promise<YieldState> {
  const body = {
    crop: input.crop.slice(0, 32),
    variety: UUID.test(input.variety) ? input.variety : null,
    zone: input.zone || null,
    sector: input.sector.slice(0, 16),
    season_type: input.season_type.slice(0, 32),
    water_regime: input.water_regime.slice(0, 32),
    low_t_ha: t(input.low_t_ha),
    typical_t_ha: t(input.typical_t_ha),
    high_t_ha: t(input.high_t_ha),
    late_sowing_loss_pct: pct(input.late_sowing_loss_pct),
    severe_problem_loss_pct: pct(input.severe_problem_loss_pct),
    source: input.source.trim().slice(0, 255),
    notes: input.notes.trim().slice(0, 4000),
  };
  const api = await getApi();
  const result =
    input.id && UUID.test(input.id)
      ? await api.PATCH("/api/v1/knowledge/reference-yields/{id}/", {
          params: { path: { id: input.id } },
          body,
        })
      : await api.POST("/api/v1/knowledge/reference-yields/", { body });
  if (!result.response.ok) return fail(result.response.status, result.error);
  revalidatePath("/connaissances/rendements");
  return { status: "done" };
}

export async function decideReferenceYield(
  _prev: YieldState,
  form: FormData,
): Promise<YieldState> {
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!UUID.test(id) || !["validate", "retire"].includes(decision))
    return { status: "error", message: "Action impossible." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/knowledge/reference-yields/{id}/decide/",
    {
      params: { path: { id } },
      body: { decision: decision as "validate" | "retire" },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath("/connaissances/rendements");
  return { status: "done" };
}
