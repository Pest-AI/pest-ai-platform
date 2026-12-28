import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Fingerprint, Landmark, Map } from "lucide-react";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, INST_SCENES } from "@/components/film/HeroFilm";
import { ProgrammeProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Suivi des investissements agricoles | PEST AI";
const DESCRIPTION =
  "Bailleurs et institutions : parcelles identifiées par un AgroID, programmes suivis depuis le terrain et résultats vérifiables, coopérative par coopérative.";

export const Route = createFileRoute("/institutions")({
  head: () =>
    pageHead({
      path: "/institutions",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Institutions", path: "/institutions" }]),
    }),
  component: InstitutionsPage,
});

function InstitutionsPage() {
  return (
    <ClientPage
      eyebrow="Institutions et bailleurs"
      title="Voyez ce que vous financez, parcelle par parcelle."
      intro="Services de l'État, projets publics, bailleurs : PEST AI donne une vue vérifiable des producteurs accompagnés, des parcelles identifiées et des résultats des programmes que vous soutenez."
      before={[
        "Des rapports consolidés tard, à partir de tableaux disparates.",
        "Peu de moyens de vérifier ce qui se passe sur le terrain.",
        "Des données de producteurs dispersées entre partenaires.",
      ]}
      after={[
        "Des programmes suivis en continu, coopérative par coopérative.",
        "Des parcelles identifiées par un AgroID et mesurées au GPS.",
        "Un même référentiel pour tous les partenaires, avec des accès contrôlés.",
      ]}
      demo={
        <HeroFilm
          scenes={INST_SCENES}
          ending={[
            "Chaque foyer localisé.",
            "Chaque aide vérifiée.",
            "Des décisions publiques fondées sur le terrain.",
          ]}
        />
      }
      benefitsTitle="Une information commune, fiable et vérifiable."
      benefits={[
        {
          icon: Fingerprint,
          title: "Des parcelles identifiées",
          text: "Chaque parcelle suivie reçoit un AgroID permanent, avec son contour, sa surface et son exploitant.",
        },
        {
          icon: Map,
          title: "Des programmes lisibles",
          text: "Producteurs accompagnés, part des femmes, parcelles, visites des agents : la situation de chaque programme, à jour.",
        },
        {
          icon: Landmark,
          title: "Un socle pour décider",
          text: "Des données structurées pour cibler les interventions et appuyer le financement et l'assurance agricoles, avec le score SFA.",
        },
      ]}
      proof={{
        title: "La situation d'un programme, d'un coup d'œil.",
        text: "Les chiffres sont agrégés à partir des coopératives inscrites au programme et mis à jour avec le travail de leurs agents.",
        visual: <ProgrammeProof />,
      }}
      second={{
        eyebrow: "La parcelle comme unité de mesure",
        title: "Un registre que chacun peut vérifier.",
        text: "Une parcelle a un identifiant unique, un exploitant et une surface mesurée. C'est la base commune entre la coopérative, l'ONG et l'institution.",
        points: [
          "AgroID unique et permanent pour chaque parcelle.",
          "Contour relevé au GPS par les agents, contrôlé à l'enregistrement.",
          "Accès limités à ce que chaque partenaire est autorisé à voir.",
        ],
        visual: <RegistreProof />,
      }}
      includedTitle="Ce que PEST AI apporte à une institution."
      included={[
        "Vue consolidée des programmes et des coopératives",
        "Parcelles identifiées par AgroID",
        "Indicateurs calculés à partir du terrain",
        "Rapports exportables en PDF et en Excel",
        "Accès contrôlés et données agrégées",
        "Carte des foyers de ravageurs et de maladies, à partir des diagnostics validés",
        "Surveillance des risques, riposte et contrôle des bénéficiaires (en préparation)",
      ]}
      ctaTitle="Voyons comment suivre vos programmes avec PEST AI."
    />
  );
}
