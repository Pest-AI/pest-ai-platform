import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { BadgeCheck, ClipboardList, Scale } from "lucide-react";
import { ClientPage } from "@/components/clients/ClientPage";
import { FieldPhones, ProductionProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Logiciel de gestion de coopérative agricole | PEST AI";
const DESCRIPTION =
  "Gérez les membres et les parcelles de votre coopérative, suivez la campagne jusqu'à la récolte et prouvez votre production aux acheteurs et aux banques.";

export const Route = createFileRoute("/cooperatives")({
  head: () =>
    pageHead({
      path: "/cooperatives",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Coopératives", path: "/cooperatives" }]),
    }),
  component: CooperativesPage,
});

function CooperativesPage() {
  return (
    <ClientPage
      eyebrow="Coopératives agricoles"
      title="Sachez, à tout moment, ce que vos membres vont produire."
      intro="PEST AI tient le registre de vos membres et de leurs parcelles, suit votre campagne jusqu'à la récolte, et vous donne une production que vous pouvez prouver à vos acheteurs et à votre banque."
      before={[
        "Des cahiers et des listes qui ne concordent jamais.",
        "Des surfaces déclarées « à vue ».",
        "La production connue seulement après la récolte.",
      ]}
      after={[
        "Un registre unique : chaque membre, chaque parcelle, un AgroID.",
        "Des parcelles mesurées au GPS par vos agents.",
        "La production attendue et récoltée, suivie au fil de la campagne.",
      ]}
      benefitsTitle="Moins de papier, plus de poids face à vos partenaires."
      benefits={[
        {
          icon: ClipboardList,
          title: "Un registre fiable",
          text: "Numéro d'adhérent, village, parcelles, surface : chaque membre est enregistré une seule fois, et ses parcelles reçoivent un AgroID permanent.",
        },
        {
          icon: Scale,
          title: "Une campagne pilotée",
          text: "Cycles de culture, visites des agents, problèmes au champ et récoltes pesées : vous voyez où en est la campagne, parcelle par parcelle.",
        },
        {
          icon: BadgeCheck,
          title: "Une production prouvée",
          text: "Des tonnages issus des récoltes réellement pesées, que vous pouvez présenter à un acheteur, à une banque ou à un partenaire.",
        },
      ]}
      proof={{
        title: "Votre production, en tonnes, avant la fin de la campagne.",
        text: "Chaque récolte pesée par un agent s'ajoute au total de la coopérative. Vous savez ce qui est déjà récolté et ce qu'il reste à venir, sans attendre le bilan.",
        visual: <ProductionProof />,
      }}
      second={{
        eyebrow: "Vos agents au champ",
        title: "Une application pensée pour le terrain.",
        text: "Vos agents préparent leur tournée, retrouvent chaque producteur et enregistrent les parcelles depuis leur téléphone, même là où le réseau ne passe pas.",
        points: [
          "Agenda des visites, avec un rappel avant chaque rendez-vous.",
          "Enrôlement des producteurs et relevé des parcelles au GPS.",
          "Connexion rapide par code PIN ; les saisies hors réseau partent à la synchronisation.",
        ],
        visual: <FieldPhones />,
      }}
      includedTitle="Tout ce qu'il faut pour démarrer une campagne."
      included={[
        "Le Web OS pour la gérance de la coopérative",
        "L'application terrain pour vos agents",
        "Registre des membres et des parcelles avec AgroID",
        "Suivi de campagne, visites et récoltes",
        "SMS de conseil aux producteurs qui l'acceptent",
      ]}
      ctaTitle="Voyons ensemble votre prochaine campagne."
    />
  );
}
