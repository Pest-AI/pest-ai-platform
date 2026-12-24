/**
 * Suivi des erreurs de l'app terrain dans le navigateur (Sentry, 23/12/2026). Actif seulement
 * si EXPO_PUBLIC_SENTRY_DSN est renseigné au moment du build (Vercel). Aucune donnée
 * personnelle (sentry-scrub.ts) ; pas d'enregistrement de session ; erreurs seulement.
 */
import { Platform } from "react-native";

import { scrubEvent } from "./sentry-scrub";

export async function startMonitoring(): Promise<boolean> {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || Platform.OS !== "web") return false;
  const Sentry = await import("@sentry/browser");
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_PEST_AI_ENVIRONMENT,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
  return true;
}
