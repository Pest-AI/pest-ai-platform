/**
 * Suivi des erreurs dans le navigateur (Sentry, 23/12/2026). Actif seulement si
 * NEXT_PUBLIC_SENTRY_DSN est renseigné (Vercel). Les rapports passent par le site lui-même
 * (/monitoring) : la politique de contenu reste limitée au site et rien n'est bloqué par les
 * bloqueurs de publicité. Aucune donnée personnelle (lib/sentry-scrub.ts), pas d'enregistrement
 * de session.
 */
import * as Sentry from "@sentry/nextjs";

import { scrubEvent } from "@/lib/sentry-scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    tunnel: "/monitoring",
    environment: process.env.NEXT_PUBLIC_PEST_AI_ENVIRONMENT,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
}

export const onRouterTransitionStart = dsn
  ? Sentry.captureRouterTransitionStart
  : undefined;
