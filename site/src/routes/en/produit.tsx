import { createFileRoute } from "@tanstack/react-router";
import { pageHead, SOFTWARE_LD, breadcrumbLd } from "@/lib/seo";
import { ProduitPage } from "@/pages/ProduitPage";

const TITLE = "PEST AI OS: farm management and traceability software";
const DESCRIPTION =
  "Farmer and plot register (AgroID), offline field app, NDVI satellite monitoring, agronomist-validated diagnosis, donor reports.";

export const Route = createFileRoute("/en/produit")({
  head: () =>
    pageHead({
      path: "/en/produit",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: [SOFTWARE_LD, breadcrumbLd([{ name: "Product", path: "/en/produit" }], "en")],
    }),
  component: ProduitPage,
});
