/** Configuration serveur du Web OS. Lue uniquement côté serveur (jamais envoyée au navigateur). */

/**
 * Serveur API selon l'environnement Vercel (variable système VERCEL_ENV, fournie par Vercel) :
 * la production parle à l'API de production, tout aperçu (dont app-staging, branche `main`) à
 * l'API de staging. Plus de réglage à faire dans Vercel, et plus de risque de mélanger les deux
 * bases (incident du 09/12/2026 : app-staging lisait la base de production).
 * Hors Vercel (poste local, tests) : API_BASE_URL, sinon l'API locale.
 */
const VERCEL_API: Record<string, string> = {
  production: "https://api.pestai.africa",
  preview: "https://api-staging.pestai.africa",
};

export function apiBaseUrl(env: Record<string, string | undefined>): string {
  const url =
    env.API_BASE_URL_OVERRIDE ||
    VERCEL_API[env.VERCEL_ENV ?? ""] ||
    env.API_BASE_URL ||
    "http://127.0.0.1:8000";
  return url.trim().replace(/\/+$/, "");
}

export const API_BASE_URL = apiBaseUrl(process.env);

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

/** Lot 28C : adresse d'aide affichée sur « Mot de passe oublié » (même valeur que l'API). */
export const SUPPORT_EMAIL = "contact@pestai.africa";
