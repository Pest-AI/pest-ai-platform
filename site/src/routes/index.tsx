import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Traction } from "@/components/landing/Traction";
import { Footer } from "@/components/landing/FinalCta";
import { Promise } from "@/components/landing/Promise";
import { Innovation } from "@/components/landing/Innovation";
import { Audiences } from "@/components/landing/Audiences";
import { Why } from "@/components/landing/Why";
import { Pilot } from "@/components/landing/Pilot";
import { Faq } from "@/components/landing/Faq";
import { HomeContact } from "@/components/landing/HomeContact";
import { NewsCarousel } from "@/components/landing/NewsCarousel";

const TITLE = "PEST AI — Chaque parcelle a une histoire. Donnons-lui une identité.";
const DESCRIPTION =
  "PEST AI OS est le registre et le suivi numériques des organisations agricoles : chaque producteur, chaque parcelle, chaque récolte, du diagnostic par photo jusqu'au rapport du bailleur et au dossier de crédit.";

export const Route = createFileRoute("/")({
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
  component: Index,
});

function Index() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <Hero />
      <Promise />
      <Innovation />
      <Why />
      <Audiences />
      <Traction />
      <Pilot />
      <NewsCarousel />
      <Faq />
      <HomeContact />
      <Footer />
    </main>
  );
}
