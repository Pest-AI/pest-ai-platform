import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import {
  ProgramBenefits,
  ProgramCta,
  ProgramHero,
  ProgramRules,
  ProgramShare,
  ProgramWho,
  ProgramWhy,
} from "@/components/partenaires/Program";

const TITLE = "Appel à partenariat : fournisseurs d'intrants agricoles | PEST AI";
const DESCRIPTION =
  "PEST AI lance un appel à partenariat auprès des fournisseurs de produits phytosanitaires, engrais, semences et biocontrôle homologués au Sénégal.";

export const Route = createFileRoute("/partenaires/fournisseurs/")({
  head: () =>
    pageHead({
      path: "/partenaires/fournisseurs",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Fournisseurs", path: "/partenaires/fournisseurs" }]),
    }),
  component: () => (
    <main className="overflow-x-clip">
      <Nav />
      <ProgramHero />
      <ProgramWhy />
      <ProgramWho />
      <ProgramBenefits />
      <ProgramRules />
      <ProgramShare />
      <ProgramCta />
      <Footer />
    </main>
  ),
});
