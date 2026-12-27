import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { LegalPage } from "@/components/legal/LegalPage";
import { MENTIONS } from "@/content/legal";

const TITLE = "Mentions légales — PEST AI";
const DESCRIPTION =
  "Qui édite le site pestai.africa, où il est hébergé, et à qui appartiennent ses contenus.";

export const Route = createFileRoute("/mentions-legales")({
  head: () => pageHead({ path: "/mentions-legales", title: TITLE, description: DESCRIPTION }),
  component: () => (
    <LegalPage
      title="Mentions légales"
      intro="Qui édite le site pestai.africa, où il est hébergé, et à qui appartiennent ses contenus."
      sections={MENTIONS}
    />
  ),
});
