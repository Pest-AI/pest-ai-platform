"use server";

/** Lot 43D : rapports au bailleur (l'API revérifie droits, dates et état du rapport). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { apiErrorMessage } from "@/lib/api/errors";
import { loadOrgContext } from "@/lib/org-context";

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TEXTS = [
  "summary",
  "context",
  "activities",
  "difficulties",
  "next_steps",
] as const;

const text = (form: FormData, key: string, max: number) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

function back(report: string, program: string, step: number, error?: string) {
  const q = new URLSearchParams({ programme: program, etape: String(step) });
  if (error) q.set("erreur", error.slice(0, 300));
  return `/programme/rapports/${report}?${q.toString()}`;
}

/** Lot 43E : rapport final (du début du programme à aujourd'hui), figé par PEST AI. */
export async function createFinalReport(form: FormData) {
  const program = text(form, "program_id", 36);
  const title = text(form, "title", 200) || "Rapport final";
  if (!UUID.test(program)) redirect("/programme/rapports");
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.POST("/api/v1/programs/{id}/reports/", {
    params: { header: ctx.header, path: { id: program } },
    body: { title, kind: "final" },
  });
  if (!data)
    redirect(
      `/programme/rapports?programme=${program}&erreur=${encodeURIComponent(apiErrorMessage(error))}`,
    );
  revalidatePath("/programme/rapports");
  redirect(back(data.id, program, 2));
}

export async function createReport(form: FormData) {
  const program = text(form, "program_id", 36);
  const start = text(form, "period_start", 10);
  const end = text(form, "period_end", 10);
  const title = text(form, "title", 200);
  const list = `/programme/rapports?programme=${program}`;
  if (!UUID.test(program)) redirect("/programme/rapports");
  if (!title || !DATE.test(start) || !DATE.test(end))
    redirect(
      `${list}&erreur=${encodeURIComponent("Indiquez le titre, le début et la fin.")}`,
    );
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.POST("/api/v1/programs/{id}/reports/", {
    params: { header: ctx.header, path: { id: program } },
    body: {
      title,
      donor: text(form, "donor", 200),
      period_start: start,
      period_end: end,
    },
  });
  if (!data)
    redirect(`${list}&erreur=${encodeURIComponent(apiErrorMessage(error))}`);
  revalidatePath("/programme/rapports");
  redirect(back(data.id, program, 2));
}

/** Enregistre l'étape et passe à la suivante (ou revient avec le message d'erreur). */
export async function saveStep(form: FormData) {
  const program = text(form, "program_id", 36);
  const report = text(form, "report_id", 36);
  const step = Number(form.get("step") ?? 1);
  const next = Number(form.get("next") ?? step + 1);
  if (!UUID.test(program) || !UUID.test(report))
    redirect("/programme/rapports");
  const body: Record<string, unknown> = {};
  if (step === 1) {
    body.title = text(form, "title", 200);
    body.donor = text(form, "donor", 200);
    if (form.get("final") !== "1") {
      const start = text(form, "period_start", 10);
      const end = text(form, "period_end", 10);
      if (!DATE.test(start) || !DATE.test(end))
        redirect(back(report, program, 1, "Indiquez le début et la fin."));
      body.period_start = start;
      body.period_end = end;
    }
  } else if (step === 2) {
    body.included = form
      .getAll("included")
      .map(String)
      .filter((x) => UUID.test(x));
  } else if (step === 3) {
    for (const key of TEXTS) body[key] = text(form, key, 10000);
    const comments: Record<string, string> = {};
    for (const [key, value] of form.entries()) {
      const id = key.startsWith("comment_") ? key.slice(8) : "";
      if (UUID.test(id)) comments[id] = String(value).trim().slice(0, 2000);
    }
    body.indicator_comments = comments;
  }
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.PATCH(
    "/api/v1/programs/{id}/reports/{report_pk}/",
    {
      params: { header: ctx.header, path: { id: program, report_pk: report } },
      body,
    },
  );
  if (!data) redirect(back(report, program, step, apiErrorMessage(error)));
  revalidatePath(`/programme/rapports/${report}`);
  redirect(back(report, program, next));
}

export async function freezeReport(form: FormData) {
  const program = text(form, "program_id", 36);
  const report = text(form, "report_id", 36);
  if (!UUID.test(program) || !UUID.test(report))
    redirect("/programme/rapports");
  const ctx = await loadOrgContext();
  const { data, error } = await ctx.api.POST(
    "/api/v1/programs/{id}/reports/{report_pk}/freeze/",
    {
      params: { header: ctx.header, path: { id: program, report_pk: report } },
    },
  );
  if (!data) redirect(back(report, program, 4, apiErrorMessage(error)));
  revalidatePath("/programme/rapports");
  revalidatePath(`/programme/rapports/${report}`);
  redirect(back(report, program, 4));
}
