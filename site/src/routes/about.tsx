import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { AboutPage } from "@/pages/AboutPage";

const TITLE = "À propos de PEST AI : agritech de Saint-Louis, Sénégal";
const DESCRIPTION =
  "PEST AI construit depuis Saint-Louis, au Sénégal, une infrastructure de données agricoles qui donne à chaque parcelle africaine une identité numérique unique, traçable et finançable. Vision, mission, équipe et partenaires.";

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
