import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/landing/Nav";
import { KeyFacts } from "@/components/landing/KeyFacts";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { SolutionsHero } from "@/components/solutions/SolutionsHero";
import { SolutionsAudiences } from "@/components/solutions/SolutionsAudiences";
import { SolutionsHow } from "@/components/solutions/SolutionsHow";
import { SolutionsImpact } from "@/components/solutions/SolutionsImpact";

const TITLE = "Solutions PEST AI — Producteurs, coopératives, institutions et finance";
const DESCRIPTION =
  "Qui PEST AI accompagne et ce que nous apportons : producteurs, coopératives, ONG et institutions, banques et assureurs. Des données agricoles fiables pour mieux décider.";

export const Route = createFileRoute("/solutions")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/solutions" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/solutions" }],
  }),
  component: SolutionsPage,
});

function SolutionsPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <SolutionsHero />
      <KeyFacts
        eyebrow="Qui nous servons"
        quote="Une même donnée fiable, utile à chaque maillon de la chaîne agricole."
        facts={[
          { value: "4", label: "familles d'acteurs accompagnées" },
          { value: "+37 %", label: "de rendement observé au champ" },
          { value: "1 964+", label: "parcelles avec une identité AgroID" },
          { value: "2 370+", label: "hectares suivis" },
        ]}
      />
      <SolutionsAudiences />
      <SolutionsHow />
      <SolutionsImpact />
      <FinalCta title="Construisons ensemble une agriculture plus intelligente avec PEST AI." />
      <Footer />
    </main>
  );
}
