import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Nav } from "@/components/landing/Nav";
import { KeyFacts } from "@/components/landing/KeyFacts";
import { FIGURES, fmt } from "@/content/figures";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { AboutHero } from "@/components/about/AboutHero";
import { AboutStory } from "@/components/about/AboutStory";
import { AboutValues } from "@/components/about/AboutValues";
import { AboutTech } from "@/components/about/AboutTech";
import { AboutTeam } from "@/components/about/AboutTeam";

const TITLE = "À propos de PEST AI : agritech de Saint-Louis, Sénégal";
const DESCRIPTION =
  "PEST AI construit l'infrastructure d'intelligence agricole de l'Afrique de l'Ouest depuis Saint-Louis : mission, vision, valeurs et équipe fondatrice.";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead({
      path: "/about",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "À propos", path: "/about" }]),
    }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <AboutHero />
      <KeyFacts
        eyebrow="PEST AI en bref"
        quote="Une intelligence agricole africaine, construite à partir de nos données, nos langues et nos réalités."
        facts={[
          { value: "Saint-Louis", label: "Cité Vauvert, Sénégal" },
          { value: "3", label: "cofondateurs complémentaires" },
          { value: `${fmt(FIGURES.parcels)}+`, label: "parcelles intégrées" },
          { value: `${fmt(FIGURES.hectares)}+`, label: "hectares digitalisés" },
        ]}
      />
      <AboutStory />
      <AboutTech />
      <AboutValues />
      <AboutTeam />
      <FinalCta />
      <Footer />
    </main>
  );
}
