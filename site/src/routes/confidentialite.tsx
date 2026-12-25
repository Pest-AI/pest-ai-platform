import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPage";
import { PRIVACY } from "@/content/legal";

const TITLE = "Politique de confidentialité — PEST AI";
const DESCRIPTION =
  "Ce que nous faisons des informations que vous nous confiez sur ce site, et vos droits.";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/confidentialite" }],
  }),
  component: () => (
    <LegalPage
      title="Politique de confidentialité"
      intro="Ce que nous faisons des informations que vous nous confiez sur ce site, et vos droits."
      sections={PRIVACY}
    />
  ),
});
