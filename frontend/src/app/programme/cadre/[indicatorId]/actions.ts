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

/** Lot 43C : valeur déclarée avec ses pièces justificatives (4 Mo au plus chacune). */
export async function submitValue(
  _prev: TargetsState,
  form: FormData,
): Promise<TargetsState> {
  const program = String(form.get("program_id") ?? "");
  const indicator = String(form.get("indicator_id") ?? "");
  const period = String(form.get("period_start") ?? "");
  if (!UUID.test(program) || !UUID.test(indicator) || !DATE.test(period))
    return { status: "error", message: "Période introuvable." };
  const value = amount(form.get("value"));
  if (value === undefined || value === null || Number(value) < 0)
    return { status: "error", message: "Écrivez la valeur en chiffres." };
  const files = form
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > 5)
    return { status: "error", message: "5 pièces au plus par envoi." };
  if (files.some((f) => f.size > 4 * 1024 * 1024))
    return { status: "error", message: "Chaque pièce fait 4 Mo au plus." };
  const body = new FormData();
  body.append("period_start", period);
  body.append("value", value);
  for (const key of ["women", "men"]) {
    const raw = String(form.get(key) ?? "").trim();
    if (raw) {
      if (!/^\d{1,7}$/.test(raw))
        return {
          status: "error",
          message: "Écrivez les femmes et les hommes en chiffres.",
        };
      body.append(key, raw);
    }
  }
  body.append(
    "comment",
    String(form.get("comment") ?? "")
      .trim()
      .slice(0, 2000),
  );
  for (const f of files) body.append("files", f, f.name);
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.POST(
    "/api/v1/programs/{id}/indicators/{indicator_pk}/values/",
    {
      params: {
        header: ctx.header,
        path: { id: program, indicator_pk: indicator },
      },
      body: body as unknown as never,
      bodySerializer: (b) => b as unknown as FormData,
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath(`/programme/cadre/${indicator}`);
  revalidatePath("/programme/cadre");
  revalidatePath("/programme");
  return {
    status: "done",
    message: "Valeur soumise : une autre personne doit la valider.",
  };
}

export async function reviewValue(
  _prev: TargetsState,
  form: FormData,
): Promise<TargetsState> {
  const program = String(form.get("program_id") ?? "");
  const indicator = String(form.get("indicator_id") ?? "");
  const value = String(form.get("value_id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (![program, indicator, value].every((x) => UUID.test(x)))
    return { status: "error", message: "Valeur introuvable." };
  const ctx = await loadOrgContext();
  const path = { id: program, value_pk: value };
  if (decision === "reject") {
    const reason = String(form.get("reason") ?? "")
      .trim()
      .slice(0, 500);
    if (!reason)
      return { status: "error", message: "Dites pourquoi vous rejetez." };
    const { data, error } = await ctx.api.POST(
      "/api/v1/programs/{id}/values/{value_pk}/reject/",
      { params: { header: ctx.header, path }, body: { reason } },
    );
    if (!data) return { status: "error", message: apiErrorMessage(error) };
  } else {
    const { data, error } = await ctx.api.POST(
      "/api/v1/programs/{id}/values/{value_pk}/validate/",
      { params: { header: ctx.header, path } },
    );
    if (!data) return { status: "error", message: apiErrorMessage(error) };
  }
  revalidatePath(`/programme/cadre/${indicator}`);
  revalidatePath("/programme/cadre");
  revalidatePath("/programme");
  return {
    status: "done",
    message: decision === "reject" ? "Valeur rejetée." : "Valeur validée.",
  };
}
