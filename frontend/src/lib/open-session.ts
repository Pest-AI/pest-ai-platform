/**
 * Ouverture d'une session Web OS après la connexion (mot de passe, ou code de double
 * authentification) : contrôle d'accès au Web OS, puis jetons en cookies httpOnly.
 */
import type { NextRequest, NextResponse } from "next/server";

import { API_BASE_URL } from "@/lib/config";
import { seeOther } from "@/lib/http";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, REFRESH_COOKIE, REFRESH_MAX_AGE, cookieOptions } from "@/lib/session";
import { canUseWebOS } from "@/lib/spaces";

export type SessionTokens = { access: string; refresh: string; session_seconds?: number };

/** Réponse qui pose la session et redirige vers `target`, ou `"terrain"` / `"serveur"` si refus. */
export async function openSession(
  request: NextRequest,
  tokens: SessionTokens,
  target: string,
): Promise<NextResponse | "terrain" | "serveur"> {
  // Web OS réservé aux rôles de gestion : un agent terrain est renvoyé vers l'application terrain.
  let allowed = false;
  try {
    const meRes = await fetch(`${API_BASE_URL}/api/v1/me/`, {
      headers: { Authorization: `Bearer ${tokens.access}` },
      cache: "no-store",
    });
    if (!meRes.ok) return "serveur";
    allowed = canUseWebOS(await meRes.json());
  } catch {
    return "serveur";
  }
  if (!allowed) {
    await revokeRefresh(tokens.refresh);
    return "terrain";
  }
  const response = seeOther(request, target);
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
