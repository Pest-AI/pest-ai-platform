import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { ResourcesHero } from "@/components/ressources/ResourcesHero";
import { NewsSection } from "@/components/ressources/NewsSection";
import { BlogSection } from "@/components/ressources/BlogSection";

const TITLE = "Ressources PEST AI — Actualités, Blog & Insights";
const DESCRIPTION =
  "Analyses, connaissances et actualités à la croisée de l'agriculture, de la donnée et de l'intelligence artificielle, par PEST AI.";

export const Route = createFileRoute("/ressources/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
  }),
  component: RessourcesPage,
});

function RessourcesPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <ResourcesHero />
      <BlogSection />
      <NewsSection />
      <FinalCta title="Construisons ensemble l'intelligence agricole de demain." />
      <Footer />
    </main>
  );
}
