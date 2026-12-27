import { createFileRoute } from "@tanstack/react-router";
import { pageHead, ORGANIZATION_LD, WEBSITE_LD, faqLd } from "@/lib/seo";
import { FAQS } from "@/content/faq";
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

const TITLE = "PEST AI : plateforme d'intelligence agricole au Sénégal";
const DESCRIPTION =
  "Logiciel de gestion et de traçabilité agricole pour coopératives, ONG, agro-industriels et banques : parcelles AgroID, suivi satellite, conseils d'agronomes.";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      path: "/",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: [ORGANIZATION_LD, WEBSITE_LD, faqLd(FAQS)],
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
