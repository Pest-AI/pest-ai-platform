import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { OffersPage } from "@/pages/OffresPage";

const TITLE = "Offres PEST AI : pilote, coopératives, ONG, agro-industrie";
const DESCRIPTION =
  "Tool (pilote), Bennoo (coopératives), Dimbali (ONG et programmes), Mbay (agro-industrie) et Kóolute (financement) : l'offre PEST AI adaptée à votre organisation.";

export const Route = createFileRoute("/offres")({
  head: () =>
    pageHead({
      path: "/offres",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Offres", path: "/offres" }]),
    }),
  component: OffersPage,
});
