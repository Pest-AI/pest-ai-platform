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
  ProgramZones,
} from "@/components/partenaires/Program";

const TITLE = "Programme Partenaires Fournisseurs — PEST AI";
const DESCRIPTION =
  "Fournisseurs d'engrais, de semences ou de produits phytosanitaires : présentez votre entreprise et votre catalogue pour rejoindre l'écosystème PEST AI OS.";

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
      <ProgramZones />
      <ProgramBenefits />
      <ProgramRules />
      <ProgramCta />
      <Footer />
    </main>
  ),
});
