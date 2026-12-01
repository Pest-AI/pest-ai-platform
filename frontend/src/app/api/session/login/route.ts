/** POST /api/session/login : connexion (formulaire), jetons stockés en cookies httpOnly. */
import type { NextRequest } from "next/server";

import { isSameOrigin, seeOther } from "@/lib/http";

import { API_BASE_URL } from "@/lib/config";
import { toInternationalPhone } from "@/lib/phone";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, REFRESH_COOKIE, REFRESH_MAX_AGE, cookieOptions } from "@/lib/session";
import { canUseWebOS } from "@/lib/spaces";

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

  const tokens = (await res.json()) as { access: string; refresh: string; session_seconds?: number };

  // Web OS réservé aux rôles de gestion : un agent terrain est renvoyé vers l'application terrain.
  let allowed = false;
  try {
    const meRes = await fetch(`${API_BASE_URL}/api/v1/me/`, {
      headers: { Authorization: `Bearer ${tokens.access}` },
      cache: "no-store",
    });
    if (!meRes.ok) return back("serveur");
    allowed = canUseWebOS(await meRes.json());
  } catch {
    return back("serveur");
  }
  if (!allowed) {
    await revokeRefresh(tokens.refresh);
    return back("terrain");
  }

  const response = seeOther(request, "/espaces");
  response.cookies.set(ACCESS_COOKIE, tokens.access, cookieOptions(ACCESS_MAX_AGE));
  response.cookies.set(REFRESH_COOKIE, tokens.refresh, cookieOptions(tokens.session_seconds ?? REFRESH_MAX_AGE));
  return response;
}

/** Invalide la session ouverte pour rien (accès refusé au Web OS). */
async function revokeRefresh(refresh: string) {
  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
  } catch {
    // Sans effet sur le refus : aucun cookie n'est posé.
  }
}
