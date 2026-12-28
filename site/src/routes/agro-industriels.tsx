import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Handshake, ScanLine, TrendingUp } from "lucide-react";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, AGRO_SCENES } from "@/components/film/HeroFilm";
import { ProductionProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Traçabilité et approvisionnement agricole | PEST AI";
const DESCRIPTION =
  "Rizeries, transformateurs, exportateurs : suivez vos producteurs sous contrat, prévoyez les volumes et tracez l'origine de vos achats, parcelle par parcelle.";

export const Route = createFileRoute("/agro-industriels")({
  head: () =>
    pageHead({
      path: "/agro-industriels",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Agro-industriels", path: "/agro-industriels" }]),
    }),
  component: AgroIndustryPage,
});

function AgroIndustryPage() {
  return (
    <ClientPage
      eyebrow="Agro-industriels et agrobusiness"
      title="Sécurisez votre approvisionnement, parcelle par parcelle."
      intro="Rizeries, transformateurs de tomate et d'oignon, exportateurs, sociétés semencières : PEST AI vous aide à suivre les producteurs sous contrat, à prévoir les volumes et à tracer l'origine de ce que vous achetez."
      before={[
        "Des volumes connus seulement au moment de la livraison.",
        "Des producteurs sous contrat difficiles à suivre sur le terrain.",
        "Une traçabilité reconstituée après coup, quand un client la demande.",
      ]}
      after={[
        "Une production estimée avant la récolte, à partir des parcelles suivies.",
        "Les producteurs contractualisés suivis par vos agents, visite après visite.",
        "L'origine de chaque achat rattachée à des parcelles identifiées par un AgroID.",
      ]}
      demo={
        <HeroFilm
          scenes={AGRO_SCENES}
          ending={[
            "Chaque contrat suivi.",
            "Chaque tonne tracée.",
            "De la parcelle à l'usine, avec des volumes que vous pouvez prévoir.",
          ]}
        />
      }
      benefitsTitle="Un bassin d'approvisionnement que vous voyez."
      benefits={[
        {
          icon: TrendingUp,
          title: "Prévoir les volumes",
          text: "Surfaces mesurées, stades des cultures et rendements attendus : une estimation de la production avant la récolte, pour planifier l'usine et la logistique.",
        },
        {
          icon: Handshake,
          title: "Suivre les producteurs sous contrat",
          text: "Registre des producteurs, visites et conseils des agents, diagnostics validés par des agronomes : tout le suivi dans un même outil.",
        },
        {
          icon: ScanLine,
          title: "Tracer l'origine",
          text: "Chaque parcelle a un AgroID ; les récoltes pesées et l'historique des traitements y sont rattachés.",
        },
      ]}
      proof={{
        title: "La production attendue, avant la récolte.",
        text: "Rendements attendus et récoltes pesées, campagne par campagne, à partir des parcelles que vos agents suivent.",
        visual: <ProductionProof />,
      }}
      second={{
        eyebrow: "Traçabilité",
        title: "De la parcelle jusqu'à l'achat.",
        text: "Quand un acheteur ou un client demande d'où vient un produit, la réponse est déjà là : la parcelle, son exploitant, sa surface et ce qui y a été fait.",
        points: [
          "AgroID unique et permanent pour chaque parcelle.",
          "Contour relevé au GPS, surface mesurée.",
          "Traitements, diagnostics et récoltes enregistrés au fil de la campagne.",
        ],
        visual: <RegistreProof />,
      }}
      includedTitle="Ce que PEST AI apporte à un agro-industriel."
      included={[
        "Registre des producteurs et des parcelles sous contrat",
        "Application terrain pour vos agents",
        "Suivi de campagne et estimation de la production",
        "Diagnostic par photo validé par des agronomes",
        "Récoltes pesées et rapports exportables",
        "Accès contrôlés pour vos partenaires : coopératives, banques",
        "Prévision des volumes corrigée par le satellite (en préparation)",
        "Automatisations : paiements calculés depuis les pesées, alertes, rapports (en préparation)",
      ]}
      ctaTitle="Voyons comment suivre votre bassin d'approvisionnement avec PEST AI."
    />
  );
}
