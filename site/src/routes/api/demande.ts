import { createFileRoute } from "@tanstack/react-router";
import { forward } from "@/server/forward";

/** Demande de démonstration ou message de contact, transmis à l'API PEST AI. */
export const Route = createFileRoute("/api/demande")({
  server: {
    handlers: {
      POST: ({ request }) => forward(request, "/api/v1/public/website-requests/"),
    },
  },
});
