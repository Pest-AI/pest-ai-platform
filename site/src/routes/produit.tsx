import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { KeyFacts } from "@/components/landing/KeyFacts";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { ProductHero } from "@/components/produit/ProductHero";
import { ProductTour } from "@/components/produit/ProductTour";
import { ProductComponents } from "@/components/produit/ProductComponents";
import { ProductFlow } from "@/components/produit/ProductFlow";
import { ProductActors } from "@/components/produit/ProductActors";
import { ProductInfra } from "@/components/produit/ProductInfra";

const TITLE = "PEST AI OS — Le système d'exploitation de l'intelligence agricole";
const DESCRIPTION =
  "PEST AI OS connecte parcelles, données agricoles, imagerie satellitaire et intelligence artificielle pour une agriculture plus traçable, productive et finançable.";

export const Route = createFileRoute("/produit")({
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
  component: ProduitPage,
});

function ProduitPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <ProductHero />
      <KeyFacts
        eyebrow="PEST AI OS en repères"
        quote="Une seule plateforme pour identifier, suivre et valoriser chaque parcelle."
        facts={[
          { value: "6", label: "capacités complémentaires" },
          { value: "1 964+", label: "parcelles intégrées" },
          { value: "2 370+", label: "hectares digitalisés" },
          { value: "Wolof · Pulaar", label: "langues des producteurs avec Fary" },
        ]}
      />
      <ProductTour />
      <ProductComponents />
      <ProductFlow />
      <ProductActors />
      <ProductInfra />
      <FinalCta title="Construisons une agriculture mieux documentée et plus intelligente." />
      <Footer />
    </main>
  );
}
