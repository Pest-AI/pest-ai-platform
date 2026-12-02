"use server";

/** Calendriers culturaux (équipe PEST AI) ; l'API revérifie droits, dates et durées. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type CalendarState = {
  status: "idle" | "error" | "done";
  message?: string;
};
export type StageInput = { name: string; start_day: number; end_day: number };
export type CalendarInput = {
  id?: string;
  crop: string;
  zone: string;
  sector: string;
  season_type: string;
  sowing_start_month: number;
  sowing_start_day: number;
  sowing_end_month: number;
  sowing_end_day: number;
  harvest_min_days: number;
  harvest_max_days: number;
  source: string;
  notes: string;
  stages: StageInput[];
};

type Season = "rainy" | "cold_dry" | "hot_dry" | "other";
const UUID = /^[0-9a-f-]{36}$/;
const int = (n: number) => Math.trunc(Number(n));

function fail(status: number, error: unknown): CalendarState {
  return {
    status: "error",
    message:
      status === 403
        ? "Les calendriers sont tenus par l'équipe agronomique PEST AI."
        : apiErrorMessage(error),
  };
}

export async function saveCalendar(
  input: CalendarInput,
): Promise<CalendarState> {
  const body = {
    crop: input.crop.slice(0, 32),
    zone: input.zone || null,
    sector: input.sector.slice(0, 16),
    season_type: input.season_type as Season,
    sowing_start_month: int(input.sowing_start_month),
    sowing_start_day: int(input.sowing_start_day),
    sowing_end_month: int(input.sowing_end_month),
    sowing_end_day: int(input.sowing_end_day),
    harvest_min_days: int(input.harvest_min_days),
    harvest_max_days: int(input.harvest_max_days),
    source: input.source.trim().slice(0, 255),
    notes: input.notes.trim().slice(0, 4000),
    stages: input.stages.slice(0, 30).map((s) => ({
      name: s.name.trim().slice(0, 120),
      start_day: int(s.start_day),
      end_day: int(s.end_day),
    })),
  };
  const api = await getApi();
  const result =
    input.id && UUID.test(input.id)
      ? await api.PATCH("/api/v1/knowledge/calendars/{id}/", {
          params: { path: { id: input.id } },
          body,
        })
      : await api.POST("/api/v1/knowledge/calendars/", { body });
  if (!result.response.ok) return fail(result.response.status, result.error);
  revalidatePath("/connaissances/calendriers");
  return { status: "done" };
}

export async function decideCalendar(
  _prev: CalendarState,
  form: FormData,
): Promise<CalendarState> {
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!UUID.test(id) || !["validate", "retire"].includes(decision))
    return { status: "error", message: "Action impossible." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/knowledge/calendars/{id}/decide/",
    {
      params: { path: { id } },
      body: { decision: decision as "validate" | "retire" },
    },
  );
  if (!response.ok) return fail(response.status, error);
  revalidatePath("/connaissances/calendriers");
  return { status: "done" };
}
