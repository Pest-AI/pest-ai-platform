import { createFileRoute } from "@tanstack/react-router";
import { pageHead, ORGANIZATION_LD, WEBSITE_LD, faqLd } from "@/lib/seo";
import { faqsFor } from "@/content/faq";
import { HomePage } from "@/pages/HomePage";

const TITLE = "PEST AI : plateforme d'intelligence agricole au Sénégal";
const DESCRIPTION =
  "Logiciel de gestion et de traçabilité agricole pour coopératives, ONG, agro-industriels et banques : parcelles AgroID, suivi satellite, conseils d'agronomes.";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      path: "/",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: [ORGANIZATION_LD, WEBSITE_LD, faqLd(faqsFor("fr"))],
    }),
  component: HomePage,
});
