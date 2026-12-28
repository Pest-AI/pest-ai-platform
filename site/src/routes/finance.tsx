import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { Gauge, HandCoins, ShieldCheck, Umbrella, Scale, Eye } from "lucide-react";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, FIN_SCENES } from "@/components/film/HeroFilm";
import { SfaScreen } from "@/components/finance/SfaScreen";

const TITLE = "Financement agricole sur données vérifiées | PEST AI";
const DESCRIPTION =
  "Banques, IMF et assureurs : le score de fiabilité agricole (SFA), des dossiers documentés depuis le terrain et des sinistres appuyés par la météo.";

export const Route = createFileRoute("/finance")({
  head: () =>
    pageHead({
      path: "/finance",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Financeurs", path: "/finance" }]),
    }),
  component: FinancePage,
});

const PRINCIPLES = [
  {
    icon: Eye,
    title: "Explicable",
    text: "Chaque point du score renvoie à un fait du terrain : une parcelle mesurée, une récolte pesée, une visite.",
  },
  {
    icon: ShieldCheck,
    title: "Avec le consentement du producteur",
    text: "Un dossier n'est partagé qu'avec l'accord du producteur, pour une demande précise.",
  },
  {
    icon: Scale,
    title: "Votre décision reste la vôtre",
    text: "PEST AI vous informe. L'octroi d'un crédit ou d'une indemnité reste votre décision, selon vos propres règles.",
  },
];

function FinancePage() {
  return (
    <ClientPage
      eyebrow="Banques, IMF et assureurs"
      title="Financez l'agriculture sur des données, pas sur des suppositions."
      intro="Le SFA, système de fiabilité agricole de PEST AI, transforme le suivi quotidien des coopératives en informations que votre comité de crédit ou votre service sinistres peut lire et vérifier."
      before={[
        "Peu d'historique sur les petits producteurs, donc un risque jugé trop élevé.",
        "Des visites de terrain coûteuses pour vérifier une parcelle ou une récolte.",
        "Des sinistres difficiles à constater, longs à instruire.",
      ]}
      after={[
        "Un score par producteur, expliqué et suivi campagne après campagne.",
        "Des parcelles identifiées par AgroID et des rendements réellement pesés.",
        "Des dossiers de sinistre appuyés par la météo et les constats des agents.",
      ]}
      demo={
        <HeroFilm
          scenes={FIN_SCENES}
          ending={[
            "Chaque crédit suivi.",
            "Chaque décision documentée.",
            "Du champ au comité de crédit, avec des preuves.",
          ]}
        />
      }
      benefitsTitle="Moins d'incertitude, des décisions plus rapides."
      benefits={[
        {
          icon: Gauge,
          title: "Un score qui s'explique",
          text: "Le SFA dit pourquoi un producteur est fiable ou à accompagner, facteur par facteur, avec la version du modèle et la date du calcul.",
        },
        {
          icon: HandCoins,
          title: "Des dossiers de crédit prêts",
          text: "Identité, parcelle, campagnes, rendements, score : la fiche à joindre à la demande, exportable en PDF.",
        },
        {
          icon: Umbrella,
          title: "Des sinistres documentés",
          text: "Pluies relevées sur la zone, déclaration avec photos et visite de constat de l'agent, réunies dans un seul dossier.",
        },
      ]}
      proof={{
        wide: true,
        title: "Le SFA, tel que vos équipes le voient.",
        text: "Quatre écrans : votre portefeuille agricole, le score expliqué d'un producteur, le dossier de crédit et le dossier de sinistre. Cliquez sur les onglets pour les parcourir.",
        visual: <SfaScreen />,
      }}
      second={{
        eyebrow: "Nos engagements",
        title: "Un score que vous pouvez défendre devant votre comité.",
        text: "Le SFA est construit à partir des données que les coopératives et leurs agents produisent chaque jour dans PEST AI. Il se met en place avec chaque institution partenaire, sur les coopératives qu'elle accompagne.",
        points: [
          "Score dynamique, recalculé à chaque campagne et historisé.",
          "Données partagées seulement avec l'accord du producteur.",
          "Aucune décision automatique : vous gardez la main.",
        ],
        visual: (
          <div className="grid gap-3">
            {PRINCIPLES.map((p) => (
              <div
                key={p.title}
                className="flex gap-4 rounded-[1.5rem] bg-mist p-6 ring-1 ring-border"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                  <p.icon className="size-6" aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-xl text-forest">{p.title}</span>
                  <span className="mt-1.5 block leading-relaxed text-ink-soft">{p.text}</span>
                </span>
              </div>
            ))}
          </div>
        ),
      }}
      includedTitle="Ce que PEST AI apporte à une banque, une IMF ou un assureur."
      included={[
        "Portefeuille agricole par coopérative",
        "Score SFA expliqué et historisé",
        "Dossiers de crédit exportables",
        "Dossiers de sinistre avec données météo",
        "Parcelles identifiées par AgroID",
        "Partage avec consentement du producteur",
        "Échéanciers calés sur la récolte",
        "Automatisations : rappels d'échéance, pré-alertes sinistre, reporting (en préparation)",
      ]}
      ctaTitle="Voyons comment le SFA peut appuyer vos décisions de crédit et d'assurance."
    />
  );
}
