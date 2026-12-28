import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import {
  AboutActivities,
  AboutHero,
  AboutMission,
  AboutPartners,
  AboutTeam,
  AboutWho,
} from "@/components/about/About";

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

function AboutPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <AboutHero />
      <AboutWho />
      <AboutMission />
      <AboutActivities />
      <AboutTeam />
      <AboutPartners />
      <FinalCta title="Parlons de votre projet." />
      <Footer />
    </main>
  );
}
