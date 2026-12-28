import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { SupplierApplicationPage } from "@/pages/SupplierApplicationPage";
const TITLE = "Candidature fournisseur | PEST AI";
const DESCRIPTION =
  "Déposez votre candidature à l'appel à partenariat fournisseurs de PEST AI en quatre étapes simples.";

export const Route = createFileRoute("/partenaires/fournisseurs/candidature")({
  head: () =>
    pageHead({
      path: "/partenaires/fournisseurs/candidature",
      title: TITLE,
      description: DESCRIPTION,
      noindex: true,
    }),
  component: SupplierApplicationPage,
});
