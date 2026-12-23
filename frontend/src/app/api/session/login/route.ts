/** POST /api/session/login : connexion (formulaire), jetons stockés en cookies httpOnly. */
import type { NextRequest } from "next/server";

import { API_BASE_URL } from "@/lib/config";
import { isSameOrigin, seeOther } from "@/lib/http";
import { type SessionTokens, openSession } from "@/lib/open-session";
import { toInternationalPhone } from "@/lib/phone";
import { MFA_COOKIE, MFA_MAX_AGE, cookieOptions } from "@/lib/session";

type LoginResponse = Partial<SessionTokens> & { mfa_required?: boolean; mfa_token?: string; mfa_setup?: boolean };

export async function POST(request: NextRequest) {
  // Formulaire envoyé depuis un autre site : refusé (protection CSRF).
  if (!isSameOrigin(request)) return new Response("Origine refusée.", { status: 403 });
  const form = await request.formData();
  // Agronomes : e-mail (décision du 01/12/2026) ; autres comptes : numéro de téléphone.
  const email = String(form.get("email") ?? "").trim().slice(0, 254);
  const phone = email ? "" : toInternationalPhone(String(form.get("phone_number") ?? ""), String(form.get("phone_country") ?? "SN"));
  const password = String(form.get("password") ?? "");
  // « Rester connecté sur cet ordinateur » : 30 jours sans utilisation ; sinon 12 heures.
  const session = form.get("remember") ? "remember" : "standard";
  const back = (reason: string) =>
    seeOther(request, email ? `/connexion?mode=email&email=${encodeURIComponent(email)}&erreur=${reason}` : `/connexion?erreur=${reason}`);

  if ((!phone && !email) || !password) return back("champs");

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/auth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(email ? { email, password, session } : { phone_number: phone, password, session }),
      cache: "no-store",
    });
  } catch {
    return back("serveur");
  }
  if (res.status === 401 || res.status === 400) return back(email ? "identifiants-email" : "identifiants");
  if (res.status === 429) return back("tentatives");
  if (!res.ok) return back("serveur");

  const body = (await res.json()) as LoginResponse;

  // Compte console : double authentification avant d'ouvrir la session (Sécurité 2).
  if (body.mfa_required && body.mfa_token) {
    const response = seeOther(request, "/connexion/verification");
    response.cookies.set(MFA_COOKIE, `${body.mfa_setup ? "s" : "c"}.${body.mfa_token}`, cookieOptions(MFA_MAX_AGE));
    return response;
  }
  if (!body.access || !body.refresh) return back("serveur");

  const opened = await openSession(request, body as SessionTokens, "/espaces");
  return typeof opened === "string" ? back(opened) : opened;
}
