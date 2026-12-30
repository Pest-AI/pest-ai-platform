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

const TITLE = "Call for partners: agricultural input suppliers | PEST AI";
const DESCRIPTION =
  "PEST AI is launching a call for partners for suppliers of crop protection products, fertilisers, seeds and biocontrol registered in Senegal.";

export const Route = createFileRoute("/en/partenaires/fournisseurs/")({
  head: () =>
    pageHead({
      path: "/en/partenaires/fournisseurs",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Fournisseurs", path: "/en/partenaires/fournisseurs" }]),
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
