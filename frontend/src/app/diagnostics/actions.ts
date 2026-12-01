"use server";

/**
 * Actions serveur des diagnostics. L'API revérifie tout : droit de revue (équipe PEST AI),
 * problème et conduite à tenir validés (D-24), message obligatoire en cas de rejet.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type FormState = { status: "idle" | "error" | "done"; message?: string };

const UUID = /^[0-9a-f-]{36}$/;

function text(form: FormData, name: string, max = 4000) {
  return String(form.get(name) ?? "")
    .trim()
    .slice(0, max);
}

export async function decideDiagnostic(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = text(form, "id");
  if (!UUID.test(id))
    return { status: "error", message: "Diagnostic introuvable." };
  const reject = form.get("decision") === "reject";
  const issue = text(form, "issue");
  const protocol = text(form, "protocol");
  if (!reject && !UUID.test(issue))
    return { status: "error", message: "Choisissez le problème retenu." };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/diagnostic-reviews/{id}/decision/",
    {
      params: { path: { id } },
      body: {
        reject,
        issue: reject ? null : issue,
        protocol: !reject && UUID.test(protocol) ? protocol : null,
        advice: text(form, "advice"),
        note: text(form, "note"),
        products: reject
          ? []
          : form
              .getAll("products")
              .map(String)
              .filter((p) => UUID.test(p))
              .slice(0, 5),
      },
    },
  );
  if (!response.ok) {
    return {
      status: "error",
      message:
        response.status === 403
          ? "Seule l'équipe agronomique PEST AI peut trancher."
          : apiErrorMessage(error, "Décision impossible."),
    };
  }
  revalidatePath("/diagnostics");
  redirect(`/diagnostics?statut=to_review&fait=${reject ? "rejet" : "valide"}`);
}

export async function reanalyseDiagnostic(form: FormData): Promise<void> {
  const id = text(form, "id");
  if (!UUID.test(id)) return;
  const api = await getApi();
  await api.POST("/api/v1/diagnostic-reviews/{id}/reanalyse/", {
    params: { path: { id } },
  });
  revalidatePath(`/diagnostics/${id}`);
}

/** Suivi à 7 jours : résultat du traitement. */
export async function recordFollowup(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const id = text(form, "id");
  const outcome = text(form, "outcome");
  if (!UUID.test(id))
    return { status: "error", message: "Diagnostic introuvable." };
  if (!outcome)
    return {
      status: "error",
      message: "Choisissez le résultat du traitement.",
    };
  const api = await getApi();
  const { error, response } = await api.POST(
    "/api/v1/diagnostic-reviews/{id}/followup/",
    {
      params: { path: { id } },
      body: { outcome: outcome as "resolved", note: text(form, "note") },
    },
  );
  if (!response.ok)
    return {
      status: "error",
      message: apiErrorMessage(error, "Suivi impossible."),
    };
  revalidatePath(`/diagnostics/${id}`);
  revalidatePath("/diagnostics");
  return { status: "done", message: "Suivi enregistré." };
}

/** « Je m'en occupe » ou « Remettre dans la file commune ». */
export async function assignDiagnostic(form: FormData): Promise<void> {
  const id = text(form, "id");
  const op = text(form, "op");
  if (!UUID.test(id) || (op !== "claim" && op !== "release")) return;
  const api = await getApi();
  const route =
    op === "claim"
      ? "/api/v1/diagnostic-reviews/{id}/claim/"
      : "/api/v1/diagnostic-reviews/{id}/release/";
  await api.POST(route, { params: { path: { id } } });
  revalidatePath(`/diagnostics/${id}`);
  revalidatePath("/diagnostics");
}

/** Depuis la fiche d'une observation : demande dans l'espace courant. */
export async function requestDiagnostic(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const observation = text(form, "observation");
  if (!UUID.test(observation))
    return { status: "error", message: "Observation introuvable." };
  const workspace = await currentWorkspace();
  if (!workspace)
    return { status: "error", message: "Choisissez d'abord un espace." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/diagnostics/", {
    params: { header: { "X-Workspace": workspace } },
    body: {
      observation,
      question: text(form, "question", 2000),
      consent: false,
    },
  });
  if (!response.ok) {
    return {
      status: "error",
      message:
        response.status === 403
          ? "Votre rôle ne permet pas de demander un diagnostic."
          : apiErrorMessage(error, "Demande impossible."),
    };
  }
  revalidatePath(`/observations/${observation}`);
  return {
    status: "done",
    message: "Demande envoyée à l'équipe agronomique PEST AI.",
  };
}

/** Le demandeur répond quand la photo ne semble pas montrer la culture déclarée. */
export async function answerCrop(form: FormData): Promise<void> {
  const id = text(form, "id");
  const choice = text(form, "choice");
  const observation = text(form, "observation");
  if (!UUID.test(id) || !["correct", "confirm", "detach"].includes(choice))
    return;
  const workspace = await currentWorkspace();
  if (!workspace) return;
  const api = await getApi();
  await api.POST("/api/v1/diagnostics/{id}/crop/", {
    params: { path: { id }, header: { "X-Workspace": workspace } },
    body: { choice: choice as "correct" | "confirm" | "detach" },
  });
  if (UUID.test(observation)) revalidatePath(`/observations/${observation}`);
}
