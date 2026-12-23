/**
 * Suivi des erreurs (Sentry, 23/12/2026) : rien de personnel ne part. Même règles que l'API
 * (backend/config/observability.py) et que le Web OS : pas de corps de requête, de cookies ni d'en-têtes
 * d'authentification ; utilisateur désigné par son identifiant seulement ; téléphones, e-mails
 * et jetons masqués dans les messages.
 */
import type { ErrorEvent } from "@sentry/browser";

const PHONE = /(?<!\d)\+?\d[\d\s.-]{7,}\d(?!\d)/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const TOKEN = /(bearer|token|password|pin|secret|key)(["'=:\s]+)[^\s"',&]+/gi;

export function scrub(text: string): string {
  return text
    .replace(TOKEN, "$1$2[masqué]")
    .replace(EMAIL, "[e-mail]")
    .replace(PHONE, "[téléphone]");
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    event.request.headers = {};
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  event.user = event.user?.id ? { id: event.user.id } : {};
  if (event.message) event.message = scrub(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrub(ex.value);
    for (const frame of ex.stacktrace?.frames ?? []) delete frame.vars;
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (crumb.message) crumb.message = scrub(crumb.message);
    delete crumb.data;
  }
  return event;
}
