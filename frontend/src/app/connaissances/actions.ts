"use server";

/**
 * Actions serveur de la base de connaissances. L'API revérifie les droits (équipe agronomique
 * PEST AI), applique les règles D-24 (statut, auteurs) et journalise chaque changement.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { FIELDS, type Kind } from "@/lib/knowledge-labels";

export type FormState = { status: "idle" | "error" | "done"; message?: string };

const UUID = /^[0-9a-f-]{36}$/;
const BASE = "/api/v1/knowledge";
const PATHS: Record<Kind, string> = {
  issue: `${BASE}/issues/`,
  crop: `${BASE}/issue-crops/`,
  zone: `${BASE}/zone-contexts/`,
  protocol: `${BASE}/protocols/`,
};

function text(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

/** Corps de la requête à partir des champs déclarés pour ce type d'élément. */
function bodyFrom(kind: Kind, form: FormData, creating: boolean) {
  const body: Record<string, unknown> = {};
  for (const f of FIELDS[kind]) {
    if (f.createOnly && !creating) continue;
    if (f.type === "multi") body[f.name] = form.getAll(f.name).map(String);
    else if (f.type === "months") body[f.name] = form.getAll(f.name).map(Number).filter((n) => n >= 1 && n <= 12);
    else if (f.type === "select") {
      const v = text(form, f.name);
      if (v) body[f.name] = v;
    } else body[f.name] = text(form, f.name);
  }
  if (creating) {
    for (const parent of ["issue", "crop", "issue_crop", "zone"]) {
      const v = text(form, parent);
      if (UUID.test(v)) body[parent] = v;
    }
  }
  if (kind === "protocol") {
    const zone = text(form, "zone");
    body.zone = UUID.test(zone) ? zone : null;
  }
  if (kind === "crop" && form.has("look_alikes_present")) body.look_alikes = form.getAll("look_alikes").map(String).filter((v) => UUID.test(v));
  body.validate = form.get("validate") === "on";
  body.comment = text(form, "comment").slice(0, 2000);
  return body;
}

/** Envoie une requête à l'API de la base (référentiel global : pas d'en-tête X-Workspace). */
async function call(method: "POST" | "PATCH", path: string, body: unknown) {
  const api = await getApi();
  // Chemins construits dynamiquement : l'API valide entièrement le corps.
  const fn = (method === "POST" ? api.POST : api.PATCH) as unknown as (
    p: string,
    init: { body: unknown },
  ) => Promise<{ data?: { id?: string }; error?: unknown; response: Response }>;
  return fn(path, { body });
}

function refused(status: number) {
  return status === 403 ? "Seule l'équipe agronomique PEST AI peut modifier la base." : null;
}

export async function saveEntry(_prev: FormState, form: FormData): Promise<FormState> {
  const kind = text(form, "kind") as Kind;
  if (!(kind in PATHS)) return { status: "error", message: "Formulaire invalide." };
  const id = text(form, "id");
  const issueId = text(form, "issue_page");
  const creating = !UUID.test(id);
  const { data, error, response } = await call(creating ? "POST" : "PATCH", creating ? PATHS[kind] : `${PATHS[kind]}${id}/`, bodyFrom(kind, form, creating));
  if (!response.ok) return { status: "error", message: refused(response.status) ?? apiErrorMessage(error, "Enregistrement impossible.") };
  revalidatePath("/connaissances");
  if (kind === "issue" && creating && data?.id) redirect(`/connaissances/${data.id}`);
  if (UUID.test(issueId)) revalidatePath(`/connaissances/${issueId}`);
  return { status: "done", message: "Enregistré." };
}

export async function decide(_prev: FormState, form: FormData): Promise<FormState> {
  const kind = text(form, "kind") as Kind;
  const id = text(form, "id");
  const decision = text(form, "decision");
  if (!(kind in PATHS) || !UUID.test(id) || !["validate", "retire", "restore"].includes(decision)) {
    return { status: "error", message: "Action invalide." };
  }
  const { error, response } = await call("POST", `${PATHS[kind]}${id}/${decision}/`, { comment: text(form, "comment").slice(0, 2000) });
  if (!response.ok) return { status: "error", message: refused(response.status) ?? apiErrorMessage(error, "Action impossible.") };
  revalidatePath("/connaissances");
  const issueId = text(form, "issue_page");
  if (UUID.test(issueId)) revalidatePath(`/connaissances/${issueId}`);
  return { status: "done" };
}

export async function importInitial(): Promise<FormState> {
  const { data, error, response } = await call("POST", `${BASE}/import-initial/`, {});
  if (!response.ok) return { status: "error", message: refused(response.status) ?? apiErrorMessage(error, "Chargement impossible.") };
  revalidatePath("/connaissances");
  const c = data as unknown as { issues: number; protocols: number };
  return { status: "done", message: `${c.issues} problèmes et ${c.protocols} conduites à tenir ajoutés, tous à valider.` };
}
