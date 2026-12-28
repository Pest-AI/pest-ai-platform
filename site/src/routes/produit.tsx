import { createFileRoute } from "@tanstack/react-router";
import { pageHead, SOFTWARE_LD, breadcrumbLd } from "@/lib/seo";
import { ProduitPage } from "@/pages/ProduitPage";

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
