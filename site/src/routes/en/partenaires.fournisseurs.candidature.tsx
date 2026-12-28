import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { SupplierApplicationPage } from "@/pages/SupplierApplicationPage";
const TITLE = "Supplier application | PEST AI";
const DESCRIPTION = "Apply to the PEST AI call for input suppliers in four simple steps.";

export const Route = createFileRoute("/en/partenaires/fournisseurs/candidature")({
  head: () =>
    pageHead({
      path: "/en/partenaires/fournisseurs/candidature",
      title: TITLE,
      description: DESCRIPTION,
      noindex: true,
    }),
  component: SupplierApplicationPage,
});
