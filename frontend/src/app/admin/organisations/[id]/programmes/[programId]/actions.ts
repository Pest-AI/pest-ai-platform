"use server";

/** Lot 43B : cadre de résultats d'un programme (console). L'API revérifie le rôle plateforme. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { readItems } from "@/lib/monitoring";

export type FrameworkState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; message: string };

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER = /^-?\d{1,12}([.,]\d{1,2})?$/;

function ids(form: FormData) {
  const organization = String(form.get("organization_id") ?? "");
  const program = String(form.get("program_id") ?? "");
  return UUID.test(organization) && UUID.test(program)
    ? { organization, program }
    : null;
}

function refresh(organization: string, program: string) {
  revalidatePath(`/admin/organisations/${organization}/programmes/${program}`);
  revalidatePath(`/admin/organisations/${organization}`);
}

/** Un nombre saisi (virgule ou point) ; "" -> null ; undefined si invalide. */
function amount(raw: FormDataEntryValue | null): string | null | undefined {
  const text = String(raw ?? "")
    .trim()
    .replace(/\s/g, "");
  if (!text) return null;
  if (!NUMBER.test(text)) return undefined;
  return text.replace(",", ".");
}

export async function installFramework(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  if (!at) return { status: "error", message: "Programme introuvable." };
  const api = await getApi();
  const { data, error } = await api.PUT(
    "/api/v1/platform/programs/{id}/framework/",
    {
      params: { path: { id: at.program } },
      body: { items: readItems(form.getAll("indicator")) },
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  return {
    status: "done",
    message: `${data.indicators.length} indicateur(s) dans le cadre de résultats.`,
  };
}

export async function saveIndicator(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  const indicator = String(form.get("indicator_id") ?? "");
  if (!at || !UUID.test(indicator))
    return { status: "error", message: "Indicateur introuvable." };
  const baseline = amount(form.get("baseline_value"));
  const target = amount(form.get("target_value"));
  if (baseline === undefined || target === undefined)
    return {
      status: "error",
      message: "Écrivez la valeur de départ et la cible en chiffres.",
    };
  const baselineDate = String(form.get("baseline_date") ?? "");
  const dates = form.getAll("milestone_date").map(String);
  const values = form.getAll("milestone_value");
  const milestones: { due_date: string; value: string }[] = [];
  for (let i = 0; i < dates.length; i++) {
    const day = dates[i] ?? "";
    const v = amount(values[i] ?? null);
    if (!day && v === null) continue;
    if (!DATE.test(day) || !v)
      return {
        status: "error",
        message: "Chaque jalon demande une date et une valeur.",
      };
    milestones.push({ due_date: day, value: v });
  }
  const frequency = String(form.get("frequency") ?? "");
  const api = await getApi();
  const { data, error } = await api.PATCH(
    "/api/v1/platform/programs/{id}/framework/{indicator_pk}/",
    {
      params: { path: { id: at.program, indicator_pk: indicator } },
      body: {
        label: String(form.get("label") ?? "")
          .trim()
          .slice(0, 200),
        baseline_value: baseline,
        baseline_date: DATE.test(baselineDate) ? baselineDate : null,
        baseline_source: String(form.get("baseline_source") ?? "")
          .trim()
          .slice(0, 300),
        target_value: target,
        milestones,
        ...(frequency
          ? {
              frequency: frequency as
                "monthly" | "quarterly" | "semiannual" | "annual",
            }
          : {}),
      },
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  return { status: "done", message: "Enregistré." };
}

export async function startMonitoring(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  if (!at) return { status: "error", message: "Programme introuvable." };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/programs/{id}/start/",
    { params: { path: { id: at.program } } },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  return { status: "done", message: "Le suivi a démarré." };
}

export async function recompute(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  if (!at) return { status: "error", message: "Programme introuvable." };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/programs/{id}/recompute/",
    { params: { path: { id: at.program } } },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  return { status: "done", message: "Indicateurs recalculés." };
}

/** Lot 43C : PEST AI valide en dernier recours (organisation sans deuxième personne). */
export async function validateFromConsole(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  const value = String(form.get("value_id") ?? "");
  if (!at || !UUID.test(value))
    return { status: "error", message: "Valeur introuvable." };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/programs/{id}/values/{value_pk}/validate/",
    { params: { path: { id: at.program, value_pk: value } } },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  return { status: "done", message: "Valeur validée par PEST AI." };
}

/** Lot 43E : clôture définitive (rapport final figé, valeurs verrouillées). */
export async function closeWithFinalReport(
  _prev: FrameworkState,
  form: FormData,
): Promise<FrameworkState> {
  const at = ids(form);
  if (!at) return { status: "error", message: "Programme introuvable." };
  if (form.get("confirm") !== "on")
    return {
      status: "error",
      message: "Cochez la case : la clôture est définitive.",
    };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/platform/programs/{id}/closure/",
    { params: { path: { id: at.program } }, body: { confirm: true } },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refresh(at.organization, at.program);
  revalidatePath(
    `/admin/organisations/${at.organization}/programmes/${at.program}/cloture`,
  );
  return { status: "done", message: "Programme clôturé." };
}
