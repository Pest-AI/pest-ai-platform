import { createFileRoute, redirect } from "@tanstack/react-router";

/** Ancienne page Solutions (lot Site 3b) : remplacée par les pages Coopératives, ONG et
 * Institutions ; l'adresse renvoie vers « Pour qui » sur l'accueil. */
export const Route = createFileRoute("/solutions")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "pour-qui", statusCode: 301 });
  },
});
