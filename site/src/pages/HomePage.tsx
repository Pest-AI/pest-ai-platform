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
import { useLocale } from "@/i18n";

/** Accueil, en français (/) et en anglais (/en). */
export function HomePage() {
  const locale = useLocale();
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
      {/* Les articles et actualités sont publiés en français. */}
      {locale === "fr" && <NewsCarousel />}
      <Faq />
      <HomeContact />
      <Footer />
    </main>
  );
}
