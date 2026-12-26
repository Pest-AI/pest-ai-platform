import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { KeyFacts } from "@/components/landing/KeyFacts";
import { FIGURES, fmt } from "@/content/figures";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { ProductHero } from "@/components/produit/ProductHero";
import { ProductComponents } from "@/components/produit/ProductComponents";
import { DataJourney } from "@/components/produit/DataJourney";
import { Trust } from "@/components/produit/Trust";
import { Innovation } from "@/components/landing/Innovation";
import { Spaces } from "@/components/produit/Spaces";
import { AgroIdValue } from "@/components/produit/AgroIdValue";
import { Deployment } from "@/components/produit/Deployment";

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
        quote="Une seule plateforme pour enregistrer, suivre et rendre compte, du champ au bailleur."
        facts={[
          { value: `${fmt(FIGURES.parcels)}+`, label: "parcelles intégrées" },
          { value: `${fmt(FIGURES.hectares)}+`, label: "hectares digitalisés" },
          { value: "Hors réseau", label: "l'application terrain fonctionne sans connexion" },
          { value: "PDF · Excel", label: "rapports bailleurs prêts à envoyer" },
        ]}
      />
      <DataJourney />
      <Spaces />
      <Innovation />
      <AgroIdValue />
      <Trust />
      <Deployment />
      <ProductComponents />
      <FinalCta title="Construisons une agriculture mieux documentée et plus intelligente." />
      <Footer />
    </main>
  );
}
