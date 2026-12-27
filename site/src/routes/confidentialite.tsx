import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { LegalPage } from "@/components/legal/LegalPage";
import { PRIVACY } from "@/content/legal";

const TITLE = "Politique de confidentialité — PEST AI";
const DESCRIPTION =
  "Ce que nous faisons des informations que vous nous confiez sur ce site, et vos droits.";

export const Route = createFileRoute("/confidentialite")({
  head: () => pageHead({ path: "/confidentialite", title: TITLE, description: DESCRIPTION }),
  component: () => (
    <LegalPage
      title="Politique de confidentialité"
      intro="Ce que nous faisons des informations que vous nous confiez sur ce site, et vos droits."
      sections={PRIVACY}
    />
  ),
});
