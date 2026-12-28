import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { ResourcesHero } from "@/components/ressources/ResourcesHero";
import { NewsSection } from "@/components/ressources/NewsSection";
import { BlogSection } from "@/components/ressources/BlogSection";

const TITLE = "Blog agriculture, données et IA en Afrique | PEST AI";
const DESCRIPTION =
  "Analyses et actualités sur l'agriculture numérique, la traçabilité, l'imagerie satellite et l'intelligence artificielle en Afrique de l'Ouest, par PEST AI.";

export const Route = createFileRoute("/ressources/")({
  head: () =>
    pageHead({
      path: "/ressources",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Ressources", path: "/ressources" }]),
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
