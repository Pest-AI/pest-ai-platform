import { createFileRoute } from "@tanstack/react-router";
import { subscribe } from "@/server/newsletter";

/** Lettre d'information : le contact est ajouté à la liste Brevo, côté serveur. */
export const Route = createFileRoute("/api/newsletter")({
  server: {
    handlers: {
      POST: ({ request }) => subscribe(request),
    },
  },
});
