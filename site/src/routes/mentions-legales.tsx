import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { LegalPage } from "@/components/legal/LegalPage";
import { COMPANY_FACTS, MENTIONS } from "@/content/legal";

const TITLE = "Mentions légales — PEST AI";
const DESCRIPTION =
  "Éditeur, directeur de la publication, hébergement et propriété intellectuelle du site pestai.africa.";

export const Route = createFileRoute("/mentions-legales")({
  head: () => pageHead({ path: "/mentions-legales", title: TITLE, description: DESCRIPTION }),
  component: () => (
    <LegalPage
      title="Mentions légales"
      intro="Qui édite le site pestai.africa, qui en est responsable, et à qui appartiennent ses contenus."
      sections={MENTIONS}
      facts={COMPANY_FACTS}
    />
  ),
});
