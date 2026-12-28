import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { LegalPage } from "@/components/legal/LegalPage";
import { TERMS } from "@/content/legal";

const TITLE = "Conditions d'utilisation du site — PEST AI";
const DESCRIPTION = "Les règles d'utilisation du site pestai.africa.";

export const Route = createFileRoute("/conditions")({
  head: () => pageHead({ path: "/conditions", title: TITLE, description: DESCRIPTION }),
  component: () => (
    <LegalPage
      title="Conditions d'utilisation du site"
      intro="Les règles d'utilisation du site pestai.africa."
      sections={TERMS}
    />
  ),
});
