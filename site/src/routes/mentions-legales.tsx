import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPage";
import { MENTIONS } from "@/content/legal";

const TITLE = "Mentions légales — PEST AI";
const DESCRIPTION =
  "Qui édite le site pestai.africa, où il est hébergé, et à qui appartiennent ses contenus.";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/mentions-legales" }],
  }),
  component: () => (
    <LegalPage
      title="Mentions légales"
      intro="Qui édite le site pestai.africa, où il est hébergé, et à qui appartiennent ses contenus."
      sections={MENTIONS}
    />
  ),
});
