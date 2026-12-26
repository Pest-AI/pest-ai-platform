import { createFileRoute } from "@tanstack/react-router";
import { FileCheck2, LineChart, ShieldCheck } from "lucide-react";
import { ClientPage } from "@/components/clients/ClientPage";
import { CadreProof, RapportProof } from "@/components/clients/visuals";
import { HeroFilm, ONG_SCENES } from "@/components/film/HeroFilm";

const TITLE =
  "PEST AI pour les ONG et les programmes — Des rapports bailleurs que vous pouvez défendre";
const DESCRIPTION =
  "Des indicateurs calculés à partir du terrain, un rapport bailleur figé en PDF et Excel, et des données de producteurs agrégées et protégées.";

export const Route = createFileRoute("/ong")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: OngPage,
});

function OngPage() {
  return (
    <ClientPage
      eyebrow="ONG et programmes"
      title="Des rapports bailleurs que vous pouvez défendre."
      intro="PEST AI suit votre programme à partir de ce qui se passe réellement chez les coopératives partenaires : vos indicateurs se calculent depuis le terrain, et votre rapport est prêt quand le bailleur le demande."
      before={[
        "Une enquête à organiser avant chaque rapport.",
        "Des chiffres difficiles à justifier devant le bailleur.",
        "La crainte d'exposer des données personnelles de producteurs.",
      ]}
      after={[
        "Des indicateurs qui se mettent à jour avec le travail des agents.",
        "Chaque chiffre relié à sa source, avec les pièces justificatives.",
        "Des chiffres agrégés, masqués sous 5 personnes : aucun nom ne sort.",
      ]}
      demo={
        <HeroFilm
          scenes={ONG_SCENES}
          ending={[
            "Chaque programme suivi.",
            "Chaque résultat prouvé.",
            "Du terrain au rapport du bailleur, sans aucun nom de producteur.",
          ]}
        />
      }
      benefitsTitle="Du temps gagné sur le suivi-évaluation, et des chiffres solides."
      benefits={[
        {
          icon: LineChart,
          title: "Un cadre de résultats vivant",
          text: "Valeur de départ, cible et réalisé pour chaque indicateur. Les producteurs accompagnés, les parcelles identifiées, les visites et la production se calculent seuls.",
        },
        {
          icon: FileCheck2,
          title: "Un rapport prêt pour le bailleur",
          text: "Le rapport se prépare en quatre étapes, se fige pour que ses chiffres ne changent plus, puis se télécharge en PDF et en Excel.",
        },
        {
          icon: ShieldCheck,
          title: "Des données protégées",
          text: "L'ONG voit des chiffres agrégés par coopérative ; tout chiffre qui porte sur moins de 5 personnes est masqué, et aucun nom de producteur n'apparaît.",
        },
      ]}
      proof={{
        title: "Où en est chaque indicateur, sans enquête supplémentaire.",
        text: "Les chiffres viennent des visites, des cycles de culture et des récoltes enregistrés par les agents. Ce que l'ONG déclare elle-même, comme les sessions de formation, est saisi avec une pièce justificative et validé par une autre personne.",
        visual: <CadreProof />,
      }}
      second={{
        eyebrow: "Le rapport bailleur",
        title: "Figé, téléchargé, envoyé.",
        text: "Le rapport reprend vos indicateurs, vos commentaires et le contexte du programme. Une fois figé, ses chiffres ne bougent plus : ce que le bailleur reçoit est ce que vous avez validé.",
        points: [
          "Préparation en quatre étapes : période, indicateurs, commentaires, aperçu.",
          "Export PDF à la présentation institutionnelle, et export Excel.",
          "Répartition femmes et hommes pour les indicateurs qui comptent des personnes.",
        ],
        visual: <RapportProof />,
      }}
      includedTitle="Un programme suivi de bout en bout."
      included={[
        "Espace programme pour l'ONG",
        "Inscription des coopératives partenaires",
        "Catalogue d'indicateurs avec leur méthode de calcul",
        "Saisie des valeurs déclarées avec pièces justificatives",
        "Rapports périodiques et rapport final",
        "Chiffres agrégés et masqués sous 5 personnes",
      ]}
      ctaTitle="Parlons de votre prochain programme."
    />
  );
}
