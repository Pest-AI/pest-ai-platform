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
import { bi } from "@/i18n";

/** Page À propos, en français (/about) et en anglais (/en/about). */
export function AboutPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <AboutHero />
      <AboutWho />
      <AboutMission />
      <AboutActivities />
      <AboutTeam />
      <AboutPartners />
      <FinalCta title={bi("Parlons de votre projet.", "Let's talk about your project.")} />
      <Footer />
    </main>
  );
}
