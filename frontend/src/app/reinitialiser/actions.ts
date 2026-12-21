"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { API_BASE_URL } from "@/lib/config";
import { apiErrorMessage } from "@/lib/api/errors";

export type ResetState = { message: string | null; expired?: boolean };

/** Lot 28C : fixe le nouveau mot de passe à partir du lien reçu par e-mail. */
export async function confirmReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const uid = String(form.get("uid") ?? "");
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("password_confirm") ?? "");
  if (!password) return { message: "Choisissez un mot de passe." };
  if (password !== confirm) return { message: "Les deux mots de passe ne sont pas identiques." };
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/auth/password-reset/confirm/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(forwarded ? { "X-Forwarded-For": forwarded } : {}) },
      body: JSON.stringify({ uid, token, new_password: password }),
      cache: "no-store",
    });
  } catch {
    return { message: "Le serveur ne répond pas. Réessayez dans un instant." };
  }
  if (res.status !== 204) {
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { message: apiErrorMessage(body), expired: Boolean(body && "token" in body) };
  }
  redirect("/connexion?mode=email&reinitialise=1");
}
