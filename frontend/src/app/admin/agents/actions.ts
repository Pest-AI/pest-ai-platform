"use server";

/**
 * Agents terrain (24/11/2026) et agronomes (01/12/2026) : créés, affectés et gérés par PEST AI
 * depuis la console. L'API revérifie le rôle plateforme à chaque appel.
 */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";
import { toInternationalPhone } from "@/lib/phone";

/** Rôles gérés par PEST AI depuis la console : mêmes écrans, mêmes règles côté API. */
const BASES = {
  agent: "/api/v1/platform/agents/",
  agronomist: "/api/v1/platform/agronomists/",
} as const;
const PAGES = {
  agent: "/admin/agents",
  agronomist: "/admin/agronomes",
} as const;
/** Lot 23D : page unique « Utilisateurs et accès » de la console. */
const USERS_PAGE = "/admin/utilisateurs";
type Kind = keyof typeof BASES;

function kindOf(form: FormData): Kind {
  return form.get("kind") === "agronomist" ? "agronomist" : "agent";
}

/** Appel à une route de la console construite selon le rôle (l'API valide tout). */
async function post(path: string, body?: unknown) {
  const api = await getApi();
  const fn = api.POST as unknown as (
    p: string,
    init: { body?: unknown },
  ) => Promise<{
    data?: Record<string, unknown>;
    error?: unknown;
    response: Response;
  }>;
  return fn(path, { body });
}

export type CreatedAgent = {
  name: string;
  firstName: string;
  phone: string;
  email: string;
  organization: string;
  code: string | null;
  emailed?: boolean;
  /** Lot 47 : nombre de tâches du programme de lancement confiées. */
  programmeTasks?: number | null;
};

export type AgentFormState =
  | { status: "idle" }
  | { status: "error"; message: string; values: Record<string, string> }
  | { status: "done"; agent: CreatedAgent };

const FIELDS = [
  "organization",
  "phone_number",
  "phone_country",
  "first_name",
  "last_name",
  "email",
  "employer",
  "title",
  "is_principal",
  "programme",
];

export async function createAgent(
  _prev: AgentFormState,
  form: FormData,
): Promise<AgentFormState> {
  const v = Object.fromEntries(
    FIELDS.map((k) => [k, String(form.get(k) ?? "")]),
  );
  const kind = kindOf(form);
  if (!v.organization)
    return {
      status: "error",
      message: "Choisissez l'organisation d'affectation.",
      values: v,
    };
  if (!v.phone_number?.trim())
    return {
      status: "error",
      message: "Indiquez le numéro de téléphone.",
      values: v,
    };
  if (kind === "agronomist" && !v.email?.trim())
    return {
      status: "error",
      message: "Indiquez l'e-mail : l'agronome s'en sert pour se connecter.",
      values: v,
    };
  const { data, error } = await post(BASES[kind], {
    organization: v.organization,
    phone_number: toInternationalPhone(v.phone_number, v.phone_country || "SN"),
    first_name: (v.first_name ?? "").trim(),
    last_name: (v.last_name ?? "").trim(),
    ...(kind === "agronomist"
      ? {
          email: (v.email ?? "").trim(),
          title: (v.title ?? "").trim(),
          is_principal: v.is_principal === "1",
          programme: v.programme === "science" || v.programme === "operations" ? v.programme : "",
        }
      : {}),
    ...(v.employer ? { employer: v.employer } : {}),
  });
  if (!data)
    return { status: "error", message: apiErrorMessage(error), values: v };
  revalidatePath(PAGES[kind]);
  revalidatePath(USERS_PAGE);
  revalidatePath("/admin/programme");
  const user = data.user as {
    first_name: string;
    last_name: string;
    phone_number: string;
    email?: string | null;
  };
  const organization = data.organization as {
    name: string;
    short_name: string;
  };
  return {
    status: "done",
    agent: {
      name: `${user.first_name} ${user.last_name}`,
      firstName: user.first_name,
      phone: user.phone_number,
      email: user.email ?? "",
      organization: organization.short_name || organization.name,
      code: (data.activation_code as string | null) ?? null,
      // Lot 28B : l'invitation de l'agronome part aussi par e-mail.
      emailed:
        (data as { invitation_email?: string | null }).invitation_email ===
        "sent",
      programmeTasks:
        (data as { programme_tasks?: number | null }).programme_tasks ?? null,
    },
  };
}

export type AgentActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "code"; code: string; emailed?: boolean };

/** Suspendre, réactiver, retirer l'agent de la coopérative, émettre un nouveau code ou
 * réinitialiser l'accès (lot 28C). */
export async function agentAction(
  _prev: AgentActionState,
  form: FormData,
): Promise<AgentActionState> {
  const id = String(form.get("membership_id") ?? "");
  const op = String(form.get("op") ?? "");
  const kind = kindOf(form);
  if (!/^[0-9a-f-]{36}$/.test(id))
    return { status: "error", message: "Affectation introuvable." };
  if (op === "code" || op === "reset") {
    // Lot 28C : « reset » efface le mot de passe, ferme les sessions et émet un nouveau code.
    const path = op === "reset" ? "reset-access" : "activation-code";
    const { data, error } = await post(`${BASES[kind]}${id}/${path}/`);
    if (!data) return { status: "error", message: apiErrorMessage(error) };
    return {
      status: "code",
      code: String(data.activation_code),
      emailed:
        (data as { invitation_email?: string | null }).invitation_email ===
        "sent",
    };
  }
  if (op === "employer") {
    const employer = String(form.get("employer") ?? "");
    if (!["pest_ai", "cooperative"].includes(employer))
      return { status: "error", message: "Choisissez l'employeur." };
    const { error, response } = await post(`${BASES[kind]}${id}/employer/`, {
      employer,
    });
    if (!response.ok)
      return { status: "error", message: apiErrorMessage(error) };
    revalidatePath(PAGES[kind]);
    revalidatePath(USERS_PAGE);
    return { status: "idle" };
  }
  if (!["suspend", "reactivate", "revoke"].includes(op))
    return { status: "error", message: "Action inconnue." };
  const { error, response } = await post(`${BASES[kind]}${id}/${op}/`);
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath(PAGES[kind]);
  revalidatePath(USERS_PAGE);
  return { status: "idle" };
}
