import { createFileRoute } from "@tanstack/react-router";
import { submitTest } from "@/server/recrutement/submit";

/** Test de recrutement : notation côté serveur, puis une ligne dans Google Sheets. */
export const Route = createFileRoute("/api/recrutement")({
  server: {
    handlers: {
      POST: ({ request }) => submitTest(request),
    },
  },
});
