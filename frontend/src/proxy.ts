/**
 * Contrôle d'accès des pages du Web OS (proxy Next.js, exécuté avant chaque page).
 *
 * - Pages protégées sans session : redirection vers /connexion.
 * - Jeton d'accès expiré ou proche de l'expiration : renouvelé auprès de l'API avec le
 *   jeton de rafraîchissement, de façon transparente pour l'utilisateur.
 * - Session refusée par l'API (401) : session effacée, retour à /connexion.
 * - API lente ou endormie (démarrage, réseau) : la session est GARDÉE ; une page d'attente
 *   se recharge seule jusqu'à ce que l'API réponde. On ne déconnecte jamais pour une panne.
 */
import { type NextRequest, NextResponse } from "next/server";

import { API_BASE_URL } from "@/lib/config";
import { requestOrigin } from "@/lib/http";
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE,
  WORKSPACE_COOKIE,
  cookieOptions,
  needsRefresh,
} from "@/lib/session";

// « /connexion/verification » : code de double authentification (comptes console), avant la session.
const PUBLIC_PATHS = ["/connexion", "/connexion/verification"];
/** Pages publiques accessibles même connecté (activation d'un compte invité). */
const OPEN_PATHS = ["/activer", "/mot-de-passe-oublie", "/reinitialiser"];

function toLogin(request: NextRequest, reason?: string) {
  const url = new URL("/connexion", requestOrigin(request));
  if (reason) url.searchParams.set("erreur", reason);
  const response = NextResponse.redirect(url);
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, WORKSPACE_COOKIE]) response.cookies.delete(name);
  return response;
}

type Refreshed = { access: string; refresh?: string; session_seconds?: number };

/** Renouvelle la session : jetons, `"expired"` (refus de l'API) ou `"unavailable"` (API injoignable). */
async function refreshTokens(refresh: string): Promise<Refreshed | "expired" | "unavailable"> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 401 || res.status === 400) return "expired";
    if (!res.ok) return "unavailable";
    return (await res.json()) as Refreshed;
  } catch {
    return "unavailable";
  }
}

/** Page d'attente pendant que l'API démarre : la session est gardée, la page se recharge seule. */
function waitingPage() {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="6"><title>Connexion au serveur… · PEST AI OS</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d2a1b;color:#fff;font-family:"Century Gothic","TeX Gyre Adventor",system-ui,sans-serif}
main{text-align:center;padding:24px;max-width:420px}.dot{width:14px;height:14px;border-radius:50%;background:#e8aa17;margin:0 auto 22px;animation:p 1.2s ease-in-out infinite}
@keyframes p{50%{transform:scale(1.6);opacity:.5}}@media (prefers-reduced-motion:reduce){.dot{animation:none}}
h1{font-size:22px;margin:0 0 8px}p{color:rgba(255,255,255,.72);line-height:1.5;margin:0}</style></head>
<body><main><div class="dot" aria-hidden="true"></div><h1>Connexion au serveur…</h1>
<p>Le serveur démarre, cela peut prendre jusqu'à une minute. Vous restez connecté : la page se recharge toute seule.</p></main></body></html>`;
  return new NextResponse(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "6", "Cache-Control": "no-store" },
  });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const isPublic = PUBLIC_PATHS.includes(pathname);
  if (OPEN_PATHS.includes(pathname)) return NextResponse.next();

  if (isPublic) {
    // Déjà connecté : inutile de revoir la page de connexion.
    return refresh
      ? NextResponse.redirect(new URL("/espaces", requestOrigin(request)))
      : NextResponse.next();
  }

  if (!refresh) return toLogin(request);
  if (!needsRefresh(access)) return NextResponse.next();

  const tokens = await refreshTokens(refresh);
  if (tokens === "expired") return toLogin(request, "session");
  if (tokens === "unavailable") return waitingPage();

  // Les nouveaux jetons sont transmis à la page en cours ET enregistrés dans le navigateur.
  request.cookies.set(ACCESS_COOKIE, tokens.access);
  if (tokens.refresh) request.cookies.set(REFRESH_COOKIE, tokens.refresh);
  const response = NextResponse.next({ request });
  response.cookies.set(ACCESS_COOKIE, tokens.access, cookieOptions(ACCESS_MAX_AGE));
  // La durée de la session repart à chaque renouvellement (12 heures, ou 30 jours « Rester connecté »).
  if (tokens.refresh) {
    response.cookies.set(REFRESH_COOKIE, tokens.refresh, cookieOptions(tokens.session_seconds ?? REFRESH_MAX_AGE));
  }
  return response;
}

export const config = {
  // Toutes les pages, sauf les fichiers techniques et les routes de session.
  // /monitoring : relais des rapports d'erreur, aussi depuis la page de connexion.
  matcher: ["/((?!api|monitoring|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
