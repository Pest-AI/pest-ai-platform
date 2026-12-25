import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import {
  ProgramBenefits,
  ProgramCta,
  ProgramHero,
  ProgramRules,
  ProgramWho,
  ProgramWhy,
} from "@/components/partenaires/Program";

const TITLE = "Appel à partenariat : fournisseurs d'intrants agricoles — PEST AI";
const DESCRIPTION =
  "PEST AI lance un appel à partenariat auprès des fournisseurs de produits phytosanitaires, engrais, semences et biocontrôle homologués au Sénégal. Candidature en ligne.";

export const Route = createFileRoute("/partenaires/fournisseurs/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <main className="overflow-x-clip">
      <Nav />
      <ProgramHero />
      <ProgramWhy />
      <ProgramWho />
      <ProgramBenefits />
      <ProgramRules />
      <ProgramCta />
      <Footer />
    </main>
  ),
});
