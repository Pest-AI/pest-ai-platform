import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Traction } from "@/components/landing/Traction";
import { Platform } from "@/components/landing/Platform";
import { ProductShowcase } from "@/components/landing/ProductShowcase";
import { Ecosystem } from "@/components/landing/Ecosystem";
import { Solutions } from "@/components/landing/Solutions";
import { Impact } from "@/components/landing/Impact";
import { Vision } from "@/components/landing/Vision";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { Faq } from "@/components/landing/Faq";
import { HomeContact } from "@/components/landing/HomeContact";
import { Featured } from "@/components/landing/Featured";
import { NewsCarousel } from "@/components/landing/NewsCarousel";

const TITLE = "PEST AI — Chaque parcelle a une histoire. Donnons-lui une identité.";
const DESCRIPTION =
  "PEST AI transforme chaque parcelle agricole en une identité numérique unique, traçable et finançable, enrichie par les données du terrain, l'imagerie satellite et l'IA.";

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
      <Hero announcement={<Featured />} />
      <Traction />
      <Platform />
      <ProductShowcase />
      <Ecosystem />
      <Solutions />
      <Impact />
      <Vision />
      <NewsCarousel />
      <FinalCta />
      <Faq />
      <HomeContact />
      <Footer />
    </main>
  );
}
