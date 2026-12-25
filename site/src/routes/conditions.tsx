import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPage";
import { TERMS } from "@/content/legal";

const TITLE = "Conditions d'utilisation du site — PEST AI";
const DESCRIPTION = "Les règles d'utilisation du site pestai.africa.";

export const Route = createFileRoute("/conditions")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/conditions" }],
  }),
  component: () => (
    <LegalPage
      title="Conditions d'utilisation du site"
      intro="Les règles d'utilisation du site pestai.africa."
      sections={TERMS}
    />
  ),
});
