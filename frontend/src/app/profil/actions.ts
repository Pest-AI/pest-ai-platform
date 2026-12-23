"use server";

/** Mon profil (lot 31) : nom, langue, mot de passe. L'API revérifie tout. */
import { revalidatePath } from "next/cache";

import { getApi } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/errors";

export type ProfileState = { status: "idle" | "error" | "done"; message?: string };

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const first = text(form, "first_name");
  const last = text(form, "last_name");
  if (!first || !last) return { status: "error", message: "Indiquez votre prénom et votre nom." };
  const language = text(form, "preferred_language");
  const api = await getApi();
  const { error, response } = await api.PATCH("/api/v1/me/", {
    body: {
      first_name: first,
      last_name: last,
      ...(["fr", "wo", "ff"].includes(language) ? { preferred_language: language as "fr" | "wo" | "ff" } : {}),
    },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error) };
  revalidatePath("/profil");
  return { status: "done", message: "Informations enregistrées." };
}

export async function changePassword(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const current = String(form.get("current_password") ?? "");
  const next = String(form.get("new_password") ?? "");
  const confirm = String(form.get("confirm_password") ?? "");
  if (!current) return { status: "error", message: "Indiquez votre mot de passe actuel." };
  if (next.length < 8) return { status: "error", message: "Le nouveau mot de passe doit faire au moins 8 caractères." };
  if (next !== confirm) return { status: "error", message: "Les deux nouveaux mots de passe ne sont pas identiques." };
  if (next === current) return { status: "error", message: "Choisissez un mot de passe différent de l'actuel." };
  const api = await getApi();
  const { error, response } = await api.POST("/api/v1/me/password/", {
    body: { current_password: current, new_password: next },
  });
  if (!response.ok) return { status: "error", message: apiErrorMessage(error, "Le mot de passe n'a pas été changé.") };
  return { status: "done", message: "Mot de passe changé. Utilisez-le à votre prochaine connexion." };
}

export type RecoveryState = { status: "idle" | "error" | "done"; message?: string; codes?: string[] };

/** Nouveaux codes de secours de la double authentification (comptes console). */
export async function regenerateRecoveryCodes(_prev: RecoveryState, form: FormData): Promise<RecoveryState> {
  const code = text(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { status: "error", message: "Entrez le code à 6 chiffres de votre application." };
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/me/mfa/recovery-codes/", { body: { code } });
  if (response.status === 429) return { status: "error", message: "Trop d'essais. Patientez une minute." };
  if (!response.ok || !data) return { status: "error", message: apiErrorMessage(error, "Code incorrect ou expiré.") };
  revalidatePath("/profil");
  return { status: "done", codes: data.recovery_codes };
}
