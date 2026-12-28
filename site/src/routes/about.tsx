import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { AboutPage } from "@/pages/AboutPage";

const TITLE = "À propos de PEST AI : agritech de Saint-Louis, Sénégal";
const DESCRIPTION =
  "PEST AI SAS, entreprise sénégalaise d'intelligence agricole basée à Saint-Louis : qui nous sommes, notre mission, nos activités, notre équipe et nos partenaires.";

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
