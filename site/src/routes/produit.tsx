import { createFileRoute } from "@tanstack/react-router";
import { pageHead, SOFTWARE_LD, breadcrumbLd } from "@/lib/seo";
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

const TITLE = "PEST AI OS : logiciel de gestion et de traçabilité agricole";
const DESCRIPTION =
  "Registre des producteurs et des parcelles (AgroID), application terrain hors ligne, suivi satellite NDVI, diagnostic validé par un agronome, rapports bailleurs.";

export const Route = createFileRoute("/produit")({
  head: () =>
    pageHead({
      path: "/produit",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: [SOFTWARE_LD, breadcrumbLd([{ name: "Produit", path: "/produit" }])],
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
