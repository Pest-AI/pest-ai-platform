"use server";

/** Lot 43B2 : l'organisation porteuse ajuste la cible et les jalons (l'API revérifie tout). */
import { revalidatePath } from "next/cache";

import { apiErrorMessage } from "@/lib/api/errors";
import { loadOrgContext } from "@/lib/org-context";

export type TargetsState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; message: string };

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER = /^-?\d{1,12}([.,]\d{1,2})?$/;

function amount(raw: FormDataEntryValue | null): string | null | undefined {
  const text = String(raw ?? "")
    .trim()
    .replace(/\s/g, "");
  if (!text) return null;
  if (!NUMBER.test(text)) return undefined;
  return text.replace(",", ".");
}

export async function saveTargets(
  _prev: TargetsState,
  form: FormData,
): Promise<TargetsState> {
  const program = String(form.get("program_id") ?? "");
  const indicator = String(form.get("indicator_id") ?? "");
  if (!UUID.test(program) || !UUID.test(indicator))
    return { status: "error", message: "Indicateur introuvable." };
  const target = amount(form.get("target_value"));
  if (target === undefined)
    return { status: "error", message: "Écrivez la cible en chiffres." };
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
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.PATCH(
    "/api/v1/programs/{id}/indicators/{indicator_pk}/",
    {
      params: {
        header: ctx.header,
        path: { id: program, indicator_pk: indicator },
      },
      body: { target_value: target, milestones },
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath(`/programme/cadre/${indicator}`);
  revalidatePath("/programme/cadre");
  return { status: "done", message: "Cible et jalons enregistrés." };
}
