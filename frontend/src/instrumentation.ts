/**
 * Suivi des erreurs côté serveur du Web OS (Sentry, 23/12/2026). Actif seulement si
 * SENTRY_DSN est renseigné (Vercel) ; aucune donnée personnelle (lib/sentry-scrub.ts).
 */
import * as Sentry from "@sentry/nextjs";

import { scrubEvent } from "@/lib/sentry-scrub";

export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.PEST_AI_ENVIRONMENT ?? process.env.VERCEL_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
}

export const onRequestError = Sentry.captureRequestError;
