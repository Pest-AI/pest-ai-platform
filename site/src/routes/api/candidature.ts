import { createFileRoute } from "@tanstack/react-router";
import { forward } from "@/server/forward";

/** Candidature fournisseur (réponses et documents), transmise à l'API PEST AI. */
export const Route = createFileRoute("/api/candidature")({
  server: {
    handlers: {
      POST: ({ request }) => forward(request, "/api/v1/public/supplier-applications/"),
    },
  },
});
