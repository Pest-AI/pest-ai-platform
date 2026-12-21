"use server";

import { headers } from "next/headers";

import { API_BASE_URL } from "@/lib/config";

export type ForgotState = { status: "idle" | "sent" | "error"; email: string; message?: string };

/** « Mot de passe oublié » (lot 28C) : demande un lien par e-mail (route publique de l'API). */
export async function requestReset(_prev: ForgotState, form: FormData): Promise<ForgotState> {
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { status: "error", email, message: "Indiquez votre adresse e-mail." };
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/auth/password-reset/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(forwarded ? { "X-Forwarded-For": forwarded } : {}) },
      body: JSON.stringify({ email }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", email, message: "Le serveur ne répond pas. Réessayez dans un instant." };
  }
  if (res.status === 429) return { status: "error", email, message: "Trop de demandes pour cette adresse. Réessayez dans une heure." };
  if (res.status === 400) return { status: "error", email, message: "Cette adresse e-mail n'est pas valide." };
  if (res.status !== 204) return { status: "error", email, message: "La demande n'a pas abouti. Réessayez dans un instant." };
  return { status: "sent", email };
}
