import { createFileRoute } from "@tanstack/react-router";
import { pageHead, ORGANIZATION_LD, WEBSITE_LD, faqLd } from "@/lib/seo";
import { faqsFor } from "@/content/faq";
import { HomePage } from "@/pages/HomePage";

const TITLE = "PEST AI: agricultural intelligence platform in Senegal";
const DESCRIPTION =
  "Farm management and traceability software for cooperatives, NGOs, agribusinesses and banks: AgroID plots, satellite monitoring, agronomist-validated advice.";

export const Route = createFileRoute("/en/")({
  head: () =>
    pageHead({
      path: "/en",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: [ORGANIZATION_LD, WEBSITE_LD, faqLd(faqsFor("en"))],
    }),
  component: HomePage,
});
