"use server";

/**
 * Actions du programme de l'équipe agronomique (lot 30). L'API revérifie tout : seul un
 * agronome principal (ou la console) confie, modifie et annule ; la personne à qui la tâche
 * est confiée la fait avancer.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

const UUID = /^[0-9a-f-]{36}$/;
/** Les deux entrées du programme : espace agronome et console (lot 31). */
const BASES = ["/agronome/programme", "/admin/programme"] as const;

function baseOf(form: FormData): string {
  const base = String(form.get("base") ?? "");
  return (BASES as readonly string[]).includes(base) ? base : BASES[0];
}

function refreshAll() {
  for (const base of BASES) revalidatePath(base);
}

export type FormState = { status: "idle" | "error" | "done"; message?: string };
type Kind = components["schemas"]["TaskKindEnum"];

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

function body(form: FormData) {
  return {
    title: text(form, "title"),
    description: text(form, "description"),
    assignee: text(form, "assignee"),
    kind: (text(form, "kind") || "other") as Kind,
    crop: text(form, "crop"),
    start_on: text(form, "start_on"),
    due_on: text(form, "due_on"),
    effort_days: text(form, "effort_days").replace(",", ".") || "1",
    priority: (text(form, "priority") === "high" ? "high" : "normal") as "high" | "normal",
    link: text(form, "link"),
    // Lot 47 : fiche complète.
    objective: text(form, "objective"),
    steps: text(form, "steps")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    deliverable: text(form, "deliverable"),
    sources: text(form, "sources"),
  };
}

/** Confier une tâche (page entière « Confier une tâche »). */
export async function createTask(_prev: FormState, form: FormData): Promise<FormState> {
  const data = body(form);
  if (!data.title) return { status: "error", message: "Donnez un titre à la tâche." };
  if (!UUID.test(data.assignee)) return { status: "error", message: "Choisissez l'agronome." };
  if (!data.start_on || !data.due_on) return { status: "error", message: "Indiquez le début et l'échéance." };
  if (data.due_on < data.start_on) return { status: "error", message: "L'échéance vient avant le début." };
  const api = await getApi();
  const { data: task, error } = await api.POST("/api/v1/agronomy/tasks/", { body: data });
  if (!task) return { status: "error", message: apiErrorMessage(error) };
  refreshAll();
  redirect(`${baseOf(form)}/${task.id}?cree=1`);
}

/** Modifier une tâche (agronome principal). */
export async function updateTask(_prev: FormState, form: FormData): Promise<FormState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Tâche introuvable." };
  const data = body(form);
  if (data.due_on < data.start_on) return { status: "error", message: "L'échéance vient avant le début." };
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/agronomy/tasks/{id}/", {
    params: { path: { id } },
    body: data,
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refreshAll();
  redirect(`${baseOf(form)}/${id}`);
}

/** Commencer, terminer (avec compte rendu) ou rouvrir. */
export async function setTaskStatus(_prev: FormState, form: FormData): Promise<FormState> {
  const id = text(form, "id");
  if (!UUID.test(id)) return { status: "error", message: "Tâche introuvable." };
  const status = text(form, "status") as "todo" | "in_progress" | "done";
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/agronomy/tasks/{id}/status/", {
    params: { path: { id } },
    body: { status, outcome: text(form, "outcome") },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  refreshAll();
  revalidatePath(`${baseOf(form)}/${id}`);
  return { status: "done" };
}

export async function cancelTask(form: FormData) {
  const id = text(form, "id");
  if (!UUID.test(id)) return;
  const api = await getApi();
  await api.POST("/api/v1/agronomy/tasks/{id}/cancel/", { params: { path: { id } } });
  refreshAll();
  redirect(`${baseOf(form)}?annulee=1`);
}

export type PlanState = {
  status: "idle" | "error" | "preview" | "done";
  message?: string;
  result?: components["schemas"]["PlanResult"];
};

/** Plan de démarrage : aperçu de la charge, puis attribution. */
export async function applyPlan(
  assignments: { crop: string; kind: Kind; assignee: string }[],
  dryRun: boolean,
): Promise<PlanState> {
  if (!assignments.length) return { status: "error", message: "Aucune ligne à attribuer." };
  if (assignments.some((a) => !UUID.test(a.assignee)))
    return { status: "error", message: "Choisissez une personne pour chaque colonne." };
  const api = await getApi();
  const { data, error } = await api.POST("/api/v1/agronomy/tasks/plan/", {
    body: { assignments, dry_run: dryRun },
  });
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  if (!dryRun) refreshAll();
  return { status: dryRun ? "preview" : "done", result: data };
}

/** Lot 41 : confier une culture (responsable, relecteur, début). L'API revérifie tout. */
export async function assignCrop(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const code = text(form, "code");
  const owner = text(form, "owner");
  const reviewer = text(form, "reviewer");
  const start = text(form, "start_on");
  const back = text(form, "back");
  if (!/^[a-z_]{2,32}$/.test(code))
    return { status: "error", message: "Culture inconnue." };
  if (!UUID.test(owner))
    return { status: "error", message: "Choisissez le responsable." };
  if (reviewer && !UUID.test(reviewer))
    return { status: "error", message: "Relecteur inconnu." };
  if (reviewer === owner)
    return {
      status: "error",
      message: "Le relecteur doit être un autre agronome.",
    };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start))
    return { status: "error", message: "Indiquez la date de début." };
  const api = await getApi();
  const { data, error } = await api.POST(
    "/api/v1/agronomy/crops/{code}/assign/",
    {
      params: { path: { code } },
      body: {
        owner,
        reviewer: reviewer || null,
        start_on: start,
        dry_run: false,
      },
    },
  );
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refreshAll();
  for (const base of [
    "/agronome/cultures",
    "/admin/programme/cultures",
    "/agronome",
  ])
    revalidatePath(base);
  redirect(
    back.startsWith("/agronome/cultures/") ||
      back.startsWith("/admin/programme/cultures/")
      ? `${back}?confiee=1`
      : `/agronome/cultures/${code}?confiee=1`,
  );
}

/** Lot 47 : cocher ou décocher une étape (la personne, son binôme ou un principal). */
export async function toggleStep(form: FormData): Promise<void> {
  const id = text(form, "id");
  const index = Number(text(form, "index"));
  if (!UUID.test(id) || !Number.isInteger(index) || index < 0) return;
  const api = await getApi();
  await api.POST("/api/v1/agronomy/tasks/{id}/steps/", {
    params: { path: { id } },
    body: { index, done: text(form, "done") === "1" },
  });
  refreshAll();
  revalidatePath(`${baseOf(form)}/${id}`);
}

export type ProgrammeState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; created: number; skipped: number };

/** Lot 47 : confier un programme de lancement à un agronome (console). */
export async function applyProgramme(_prev: ProgrammeState, form: FormData): Promise<ProgrammeState> {
  const person = text(form, "person");
  const programme = text(form, "programme");
  if (!UUID.test(person)) return { status: "error", message: "Agronome introuvable." };
  if (programme !== "science" && programme !== "operations")
    return { status: "error", message: "Choisissez le programme." };
  const api = await getApi();
  const { data, error } = await api.POST("/api/v1/agronomy/programmes/apply/", {
    body: { person, programme, dry_run: false },
  });
  if (!data) return { status: "error", message: apiErrorMessage(error) };
  refreshAll();
  revalidatePath("/admin/agronomes");
  return { status: "done", created: data.created, skipped: data.skipped.length };
}
