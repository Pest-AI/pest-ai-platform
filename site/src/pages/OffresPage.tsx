import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Factory,
  GraduationCap,
  Check,
  CloudSun,
  HandHeart,
  ListChecks,
  MessageSquareText,
  Microscope,
  Smartphone,
  Sparkles,
  TestTube,
  Users,
  Volume2,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer } from "@/components/landing/FinalCta";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { DEMO_URL, OFFER_CHOICES, offerUrl, type OfferId } from "@/lib/contact";
import type { RemoteOffer } from "@/lib/remote-offers";
import { bi, useDict, useI18n } from "@/i18n";

type Offer = {
  id: string;
  icon: LucideIcon;
  /** Nom commercial de l'offre. */
  brand: string;
  name: string;
  who: string;
  pitch: string;
  outcomes: string[];
  features: string[];
  terms: [string, string][];
  highlight?: string;
  more?: { to: "/cooperatives" | "/ong" | "/agro-industriels" | "/finance"; label: string };
  /** Lot 49 : faux = « bientôt disponible ». */
  available?: boolean;
};

const CONTACT_OFFERS: readonly string[] = OFFER_CHOICES.map((o) => o.id);

/** Lot 49 : les offres de la console font foi ; icône et lien « solution » viennent du site. */
function mergeOffers(remote: RemoteOffer[] | null | undefined): Offer[] {
  if (!remote?.length) return OFFERS;
  return remote.map((r) => {
    const local = OFFERS.find((o) => o.id === r.code);
    return {
      id: r.code,
      icon: local?.icon ?? Sparkles,
      brand: r.brand || r.name,
      name: r.name,
      who: r.audience,
      pitch: r.pitch,
      outcomes: r.outcomes,
      features: r.features,
      terms: r.terms,
      ...(r.highlight ? { highlight: r.highlight } : {}),
      ...(local?.more ? { more: local.more } : {}),
      available: r.is_available,
    };
  });
}

const OFFERS: Offer[] = [
  {
    id: "pilote",
    brand: "Tool",
    icon: Sparkles,
    name: "Pilote",
    who: "Toute organisation qui découvre PEST AI",
    pitch:
      "Une campagne sur vos propres producteurs pour voir PEST AI fonctionner, avant de vous engager plus loin.",
    outcomes: [
      "Des parcelles identifiées et mesurées dès le début de la campagne",
      "La campagne suivie jusqu'à la récolte pesée",
      "Un bilan chiffré pour décider de la suite",
    ],
    features: [
      "Cadrage : zone, cultures, producteurs, indicateurs",
      "Enrôlement des producteurs et AgroID de chaque parcelle",
      "Console Web OS et application des agents",
      "Diagnostic par photo validé par un agronome",
      "Suivi des visites, des étapes et des récoltes",
      "Rapport de fin de campagne",
    ],
    terms: [
      ["Durée", "Une campagne"],
      ["Mise en place", "Formation des agents incluse"],
      ["Ensuite", "Passage à Bennoo, Dimbali ou Mbay"],
    ],
    highlight: "Recommandé pour commencer",
  },
  {
    id: "cooperative",
    brand: "Bennoo",
    icon: Users,
    name: "Coopérative",
    who: "Coopératives et unions de producteurs",
    pitch:
      "Le registre, la campagne et la production de tous vos membres, saison après saison, dans un seul outil.",
    outcomes: [
      "Un registre à jour des membres et des parcelles",
      "Une production connue avant la récolte",
      "Des chiffres à montrer aux acheteurs et à la banque",
    ],
    features: [
      "Registre des membres et AgroID de toutes les parcelles",
      "Itinéraires techniques et suivi des étapes",
      "Application des agents, même hors connexion",
      "Diagnostic par photo et conseils aux producteurs",
      "Production attendue et pesée, parcelle par parcelle",
      "Carte des parcelles et rapports exportables",
    ],
    terms: [
      ["Durée", "Par campagne, renouvelable"],
      ["Mise en place", "Enrôlement et formation des agents"],
      ["Accès", "Console, app agents, app producteurs"],
    ],
    more: { to: "/cooperatives", label: "Voir la solution coopératives" },
  },
  {
    id: "programme",
    brand: "Dimbali",
    icon: HandHeart,
    name: "Programme",
    who: "ONG, projets de développement et institutions",
    pitch:
      "Plusieurs coopératives suivies dans un même programme, avec des indicateurs et des rapports pour le bailleur.",
    outcomes: [
      "Des indicateurs calculés depuis le terrain, pas déclarés",
      "Des rapports bailleurs prêts, que vous pouvez défendre",
      "Une vue de chaque coopérative du programme",
    ],
    features: [
      "Espace programme et cadre de résultats",
      "Toutes les fonctions de l'offre Coopérative",
      "Indicateurs consolidés (producteurs, femmes, parcelles)",
      "Rapports figés, exportables en PDF et en Excel",
      "Données séparées par organisation, petits effectifs masqués",
      "Accès pour le bailleur et les partenaires",
    ],
    terms: [
      ["Durée", "La durée du programme"],
      ["Mise en place", "Cadrage des indicateurs avec votre équipe"],
      ["Budget", "S'intègre dans le budget du projet"],
    ],
    more: { to: "/ong", label: "Voir la solution ONG et programmes" },
  },
  {
    id: "agro-industrie",
    brand: "Mbay",
    icon: Factory,
    name: "Agro-industrie",
    who: "Rizeries, transformateurs, exportateurs, sociétés semencières",
    pitch:
      "Vos producteurs sous contrat suivis sur le terrain, la production estimée avant la récolte et l'origine de vos achats tracée.",
    outcomes: [
      "Des volumes prévus pour planifier l'usine et la logistique",
      "Des producteurs sous contrat suivis visite après visite",
      "L'origine de chaque achat rattachée à des parcelles",
    ],
    features: [
      "Registre des producteurs et des parcelles sous contrat",
      "Application terrain pour vos agents",
      "Estimation de la production par parcelle et par zone",
      "Diagnostic par photo validé par des agronomes",
      "Récoltes pesées et historique des traitements",
      "Accès pour vos coopératives et vos banques partenaires",
    ],
    terms: [
      ["Durée", "Par campagne, renouvelable"],
      ["Mise en place", "Enrôlement du bassin d'approvisionnement"],
      ["Option", "Intégrations avec vos logiciels"],
    ],
    more: { to: "/agro-industriels", label: "Voir la solution agro-industriels" },
  },
  {
    id: "financement",
    brand: "Kóolute",
    icon: Banknote,
    name: "Financement (SFA)",
    who: "Banques, IMF et assureurs agricoles",
    pitch:
      "Le score de fiabilité SFA et des dossiers vérifiables sur les producteurs et les coopératives que vous financez ou assurez.",
    outcomes: [
      "Des décisions de crédit appuyées sur le terrain",
      "Un portefeuille agricole suivi en continu",
      "Des sinistres instruits avec la météo et les constats",
    ],
    features: [
      "Score SFA expliqué et historisé",
      "Portefeuille agricole par coopérative",
      "Dossiers de crédit documentés",
      "Appui à l'instruction des sinistres",
      "Partage des données avec l'accord du producteur",
      "Exports pour vos outils internes",
    ],
    terms: [
      ["Durée", "Licence annuelle ou par dossier"],
      ["Mise en place", "Paramétrage avec vos équipes risques"],
      ["Données", "Partagées avec consentement"],
    ],
    more: { to: "/finance", label: "Voir la solution finance" },
  },
];

const OPTIONS: { icon: LucideIcon; label: string; text: string }[] = [
  {
    icon: Workflow,
    label: "Intégrations et automatisations",
    text: "Liens avec votre ERP ou vos tableaux, paiement des producteurs à partir des pesées, rapports envoyés automatiquement.",
  },
  {
    icon: MessageSquareText,
    label: "SMS et messages vocaux",
    text: "Alertes, rappels et conseils aux producteurs, même sans smartphone.",
  },
  {
    icon: GraduationCap,
    label: "Formation et accompagnement",
    text: "Formation de nouveaux agents et accompagnement terrain au-delà de la mise en place.",
  },
];

const SERVICES: { icon: LucideIcon; label: string; text: string }[] = [
  {
    icon: Microscope,
    label: "Diagnostic par photo",
    text: "Proposé par l'IA, validé par un agronome avant toute réponse.",
  },
  {
    icon: MessageSquareText,
    label: "SMS aux producteurs",
    text: "Alertes et conseils, même sans smartphone.",
  },
  {
    icon: CloudSun,
    label: "Météo et alertes",
    text: "Prévisions de la zone et alertes quotidiennes.",
  },
  {
    icon: Smartphone,
    label: "App du producteur",
    text: "Son champ, son AgroID, ses diagnostics et ses conseils.",
  },
  {
    icon: ListChecks,
    label: "Itinéraires techniques",
    text: "Les étapes de chaque culture, suivies parcelle par parcelle.",
  },
  {
    icon: TestTube,
    label: "Mesure du sol",
    text: "Analyse au champ ou au laboratoire, doses conseillées.",
  },
  {
    icon: Volume2,
    label: "Conseils lus en wolof",
    text: "Les conseils du jour lus à voix haute dans l'app.",
  },
];

const AFTER = [
  ["Vous choisissez une offre", "Le formulaire s'ouvre avec l'offre déjà indiquée."],
  ["Nous vous appelons", "Zone, cultures, nombre de producteurs : nous cadrons votre besoin."],
  ["Vous recevez une proposition", "Le périmètre, le calendrier de mise en place et le devis."],
  ["Nous déployons", "Enrôlement des parcelles, formation des agents, démarrage du suivi."],
];

const OFFRES_EN: Record<string, string> = {
  "Toute organisation qui découvre PEST AI": "Any organisation discovering PEST AI",
  Pilote: "Pilot",
  "Une campagne sur vos propres producteurs pour voir PEST AI fonctionner, avant de vous engager plus loin.":
    "One season with your own farmers to see PEST AI at work before committing further.",
  "Des parcelles identifiées et mesurées dès le début de la campagne":
    "Plots identified and measured from the start of the season",
  "La campagne suivie jusqu'à la récolte pesée":
    "The season tracked through to the weighed harvest",
  "Un bilan chiffré pour décider de la suite": "A quantified review to decide on next steps",
  "Cadrage : zone, cultures, producteurs, indicateurs": "Scoping: area, crops, farmers, indicators",
  "Enrôlement des producteurs et AgroID de chaque parcelle":
    "Farmer enrolment and an AgroID for every plot",
  "Console Web OS et application des agents": "Web OS console and agent app",
  "Diagnostic par photo validé par un agronome": "Photo diagnosis validated by an agronomist",
  "Suivi des visites, des étapes et des récoltes": "Tracking of visits, steps and harvests",
  "Rapport de fin de campagne": "End-of-season report",
  Durée: "Duration",
  "Une campagne": "One season",
  "Mise en place": "Setup",
  "Formation des agents incluse": "Agent training included",
  Ensuite: "Next",
  "Passage à Bennoo, Dimbali ou Mbay": "Move to Bennoo, Dimbali or Mbay",
  "Recommandé pour commencer": "Recommended to start",
  "Bientôt disponible": "Coming soon",
  Coopérative: "Cooperative",
  "Coopératives et unions de producteurs": "Cooperatives and farmer unions",
  "Le registre, la campagne et la production de tous vos membres, saison après saison, dans un seul outil.":
    "The register, season and production of all your members, season after season, in one tool.",
  "Un registre à jour des membres et des parcelles": "An up-to-date register of members and plots",
  "Une production connue avant la récolte": "Production known before harvest",
  "Des chiffres à montrer aux acheteurs et à la banque": "Figures to show buyers and the bank",
  "Registre des membres et AgroID de toutes les parcelles":
    "Member register and AgroID for every plot",
  "Itinéraires techniques et suivi des étapes": "Crop plans and step tracking",
  "Application des agents, même hors connexion": "Agent app, even offline",
  "Diagnostic par photo et conseils aux producteurs": "Photo diagnosis and advice to farmers",
  "Production attendue et pesée, parcelle par parcelle":
    "Expected and weighed production, plot by plot",
  "Carte des parcelles et rapports exportables": "Plot map and exportable reports",
  "Par campagne, renouvelable": "Per season, renewable",
  "Enrôlement et formation des agents": "Enrolment and agent training",
  Accès: "Access",
  "Console, app agents, app producteurs": "Console, agent app, farmer app",
  "Voir la solution coopératives": "See the cooperatives solution",
  Programme: "Programme",
  "ONG, projets de développement et institutions": "NGOs, development projects and institutions",
  "Plusieurs coopératives suivies dans un même programme, avec des indicateurs et des rapports pour le bailleur.":
    "Several cooperatives tracked in one programme, with indicators and reports for the donor.",
  "Des indicateurs calculés depuis le terrain, pas déclarés":
    "Indicators calculated from field data, not self-reported",
  "Des rapports bailleurs prêts, que vous pouvez défendre":
    "Donor reports ready to go, that you can stand behind",
  "Une vue de chaque coopérative du programme": "A view of each cooperative in the programme",
  "Espace programme et cadre de résultats": "Programme workspace and results framework",
  "Toutes les fonctions de l'offre Coopérative": "All the features of the Cooperative plan",
  "Indicateurs consolidés (producteurs, femmes, parcelles)":
    "Consolidated indicators (farmers, women, plots)",
  "Rapports figés, exportables en PDF et en Excel": "Locked reports, exportable to PDF and Excel",
  "Données séparées par organisation, petits effectifs masqués":
    "Data separated by organisation, small groups hidden",
  "Accès pour le bailleur et les partenaires": "Access for the donor and partners",
  "La durée du programme": "The length of the programme",
  "Cadrage des indicateurs avec votre équipe": "Indicator scoping with your team",
  Budget: "Budget",
  "S'intègre dans le budget du projet": "Fits into the project budget",
  "Voir la solution ONG et programmes": "See the NGOs and programmes solution",
  "Agro-industrie": "Agribusiness",
  "Rizeries, transformateurs, exportateurs, sociétés semencières":
    "Rice mills, processors, exporters, seed companies",
  "Vos producteurs sous contrat suivis sur le terrain, la production estimée avant la récolte et l'origine de vos achats tracée.":
    "Your contract farmers followed in the field, production estimated before harvest and the origin of your purchases traced.",
  "Des volumes prévus pour planifier l'usine et la logistique":
    "Forecast volumes to plan your plant and logistics",
  "Des producteurs sous contrat suivis visite après visite":
    "Contract farmers followed visit after visit",
  "L'origine de chaque achat rattachée à des parcelles":
    "The origin of every purchase linked to plots",
  "Registre des producteurs et des parcelles sous contrat":
    "Register of contract farmers and their plots",
  "Application terrain pour vos agents": "Field app for your agents",
  "Estimation de la production par parcelle et par zone":
    "Production estimates by plot and by area",
  "Diagnostic par photo validé par des agronomes": "Photo diagnosis validated by agronomists",
  "Récoltes pesées et historique des traitements": "Weighed harvests and treatment history",
  "Accès pour vos coopératives et vos banques partenaires":
    "Access for your partner cooperatives and banks",
  "Enrôlement du bassin d'approvisionnement": "Enrolment of your sourcing area",
  Option: "Option",
  "Intégrations avec vos logiciels": "Integrations with your software",
  "Voir la solution agro-industriels": "See the agribusiness solution",
  "Financement (SFA)": "Financing (SFA)",
  "Banques, IMF et assureurs agricoles": "Banks, MFIs and agricultural insurers",
  "Le score de fiabilité SFA et des dossiers vérifiables sur les producteurs et les coopératives que vous financez ou assurez.":
    "The SFA reliability score and verifiable files on the farmers and cooperatives you finance or insure.",
  "Des décisions de crédit appuyées sur le terrain": "Lending decisions backed by field data",
  "Un portefeuille agricole suivi en continu": "An agricultural portfolio monitored continuously",
  "Des sinistres instruits avec la météo et les constats":
    "Claims handled with weather data and field reports",
  "Score SFA expliqué et historisé": "Explained and recorded SFA score",
  "Portefeuille agricole par coopérative": "Agricultural portfolio by cooperative",
  "Dossiers de crédit documentés": "Documented loan files",
  "Appui à l'instruction des sinistres": "Support for claims handling",
  "Partage des données avec l'accord du producteur": "Data sharing with the farmer's consent",
  "Exports pour vos outils internes": "Exports for your internal tools",
  "Licence annuelle ou par dossier": "Annual licence or per file",
  "Paramétrage avec vos équipes risques": "Configuration with your risk teams",
  Données: "Data",
  "Partagées avec consentement": "Shared with consent",
  "Voir la solution finance": "See the finance solution",
  "Intégrations et automatisations": "Integrations and automation",
  "Liens avec votre ERP ou vos tableaux, paiement des producteurs à partir des pesées, rapports envoyés automatiquement.":
    "Links with your ERP or spreadsheets, farmer payments based on weighings, reports sent automatically.",
  "SMS et messages vocaux": "SMS and voice messages",
  "Alertes, rappels et conseils aux producteurs, même sans smartphone.":
    "Alerts, reminders and advice for farmers, even without a smartphone.",
  "Formation et accompagnement": "Training and support",
  "Formation de nouveaux agents et accompagnement terrain au-delà de la mise en place.":
    "Training of new agents and field support beyond the initial setup.",
  "Diagnostic par photo": "Photo diagnosis",
  "Proposé par l'IA, validé par un agronome avant toute réponse.":
    "Suggested by AI, validated by an agronomist before any answer.",
  "SMS aux producteurs": "SMS to farmers",
  "Alertes et conseils, même sans smartphone.": "Alerts and advice, even without a smartphone.",
  "Météo et alertes": "Weather and alerts",
  "Prévisions de la zone et alertes quotidiennes.": "Area forecasts and daily alerts.",
  "App du producteur": "Farmer app",
  "Son champ, son AgroID, ses diagnostics et ses conseils.":
    "Their field, their AgroID, their diagnoses and their advice.",
  "Itinéraires techniques": "Crop plans",
  "Les étapes de chaque culture, suivies parcelle par parcelle.":
    "The steps of each crop, tracked plot by plot.",
  "Mesure du sol": "Soil testing",
  "Analyse au champ ou au laboratoire, doses conseillées.":
    "Field or laboratory analysis, recommended doses.",
  "Conseils lus en wolof": "Advice read in Wolof",
  "Les conseils du jour lus à voix haute dans l'app.": "Today's advice read aloud in the app.",
  "Vous choisissez une offre": "You choose a plan",
  "Le formulaire s'ouvre avec l'offre déjà indiquée.":
    "The form opens with the plan already filled in.",
  "Nous vous appelons": "We call you",
  "Zone, cultures, nombre de producteurs : nous cadrons votre besoin.":
    "Area, crops, number of farmers: we scope your needs.",
  "Vous recevez une proposition": "You receive a proposal",
  "Le périmètre, le calendrier de mise en place et le devis.":
    "The scope, the setup schedule and the quote.",
  "Nous déployons": "We deploy",
  "Enrôlement des parcelles, formation des agents, démarrage du suivi.":
    "Plot enrolment, agent training, start of monitoring.",
  Offres: "Plans",
  "Des offres conçues pour chaque acteur de la filière agricole.":
    "Plans designed for every player in the agricultural value chain.",
  "Coopératives, programmes de développement, agro-industriels et institutions financières : chaque offre combine la plateforme PEST AI OS, l'application terrain et l'accompagnement de nos équipes. Choisissez la vôtre, nous préparons avec vous sa mise en place.":
    "Cooperatives, development programmes, agribusinesses and financial institutions: each plan combines the PEST AI OS platform, the field app and support from our teams. Choose yours, and we will prepare the setup with you.",
  Offre: "Plan",
  "Ce que vous obtenez": "What you get",
  "Choisir cette offre": "Choose this plan",
  "Voir d'abord une démo": "See a demo first",
  "Fonctionnalités incluses": "Included features",
  "Services et options": "Services and options",
  "Complétez votre offre selon vos besoins.": "Complete your plan to suit your needs.",
  "Ces services s'ajoutent à n'importe quelle offre.": "These services can be added to any plan.",
  "Après votre choix": "After your choice",
  "Comment se passe la mise en place.": "How the setup works.",
  "Chaque offre est proposée sur devis, selon le nombre de producteurs, la zone et les services choisis.":
    "Each plan is quoted individually, based on the number of farmers, the area and the services chosen.",
};

/** Page Offres, en français (/offres) et en anglais (/en/offres). */
export function OffersPage({ remote }: { remote?: RemoteOffer[] | null }) {
  const L = useDict(OFFRES_EN);
  const { lp } = useI18n();
  const offers = mergeOffers(remote);
  return (
    <>
      <Nav />
      <main>
        <section className="bg-forest-deep px-5 pt-36 pb-16 text-on-dark md:px-10 md:pt-44 md:pb-20">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="mx-auto max-w-3xl text-center">
              <Eyebrow tone="light" className="justify-center">
                {L("Offres")}
              </Eyebrow>
              <h1 className="mt-5 text-4xl leading-[1.04] md:text-6xl">
                {L("Des offres conçues pour chaque acteur de la filière agricole.")}
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-on-dark-soft">
                {L(
                  "Coopératives, programmes de développement, agro-industriels et institutions financières : chaque offre combine la plateforme PEST AI OS, l'application terrain et l'accompagnement de nos équipes. Choisissez la vôtre, nous préparons avec vous sa mise en place.",
                )}
              </p>
            </Reveal>
            <nav aria-label={L("Offres")} className="mt-10 flex flex-wrap justify-center gap-2">
              {offers.map((o) => (
                <a
                  key={o.id}
                  href={`#${o.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-on-dark/10 px-4 py-2 text-sm font-semibold ring-1 ring-line-dark transition hover:bg-on-dark/15"
                >
                  <o.icon className="size-4 text-sun" aria-hidden /> {o.brand}
                  <span className="font-normal text-on-dark-soft">· {L(o.name)}</span>
                </a>
              ))}
            </nav>
          </div>
        </section>

        <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem] space-y-6">
            {offers.map((o) => (
              <Reveal key={o.id}>
                <article
                  id={o.id}
                  className={
                    o.highlight
                      ? "grid scroll-mt-28 gap-8 rounded-[2rem] bg-forest p-7 text-on-dark md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14"
                      : "grid scroll-mt-28 gap-8 rounded-[2rem] bg-mist p-7 ring-1 ring-border md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14"
                  }
                >
                  <div className="flex flex-col">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={
                          o.highlight
                            ? "grid size-12 place-items-center rounded-2xl bg-sun text-sun-foreground"
                            : "grid size-12 place-items-center rounded-2xl bg-leaf-soft text-leaf"
                        }
                      >
                        <o.icon className="size-6" aria-hidden />
                      </span>
                      {o.highlight ? (
                        <span className="rounded-full bg-sun px-3 py-1 text-xs font-semibold text-sun-foreground">
                          {L(o.highlight)}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-6 text-4xl md:text-5xl">{o.brand}</h2>
                    {o.available === false ? (
                      <span className="mt-3 inline-flex w-fit self-start rounded-full bg-sun/20 px-3 py-1 text-xs font-semibold text-ink">
                        {L("Bientôt disponible")}
                      </span>
                    ) : null}
                    <p
                      className={
                        o.highlight
                          ? "mt-2 text-sm text-on-dark-soft"
                          : "mt-2 text-sm text-ink-soft"
                      }
                    >
                      {L("Offre")} {L(o.name)}
                    </p>
                    <p
                      className={
                        o.highlight
                          ? "mt-1 text-sm text-sun"
                          : "mt-1 text-sm font-semibold text-leaf"
                      }
                    >
                      {L(o.who)}
                    </p>
                    <p
                      className={
                        o.highlight
                          ? "mt-5 text-lg leading-relaxed text-on-dark-soft"
                          : "mt-5 text-lg leading-relaxed text-ink-soft"
                      }
                    >
                      {L(o.pitch)}
                    </p>
                    <p className="mt-7 text-sm font-semibold">{L("Ce que vous obtenez")}</p>
                    <ul className="mt-3 space-y-2.5">
                      {o.outcomes.map((it) => (
                        <li key={it} className="flex gap-2.5 leading-snug">
                          <Check
                            className={
                              o.highlight
                                ? "mt-0.5 size-5 shrink-0 text-sun"
                                : "mt-0.5 size-5 shrink-0 text-leaf"
                            }
                            aria-hidden
                          />
                          <span className={o.highlight ? "text-on-dark" : "text-forest"}>
                            {L(it)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-9">
                      <a
                        href={lp(
                          CONTACT_OFFERS.includes(o.id) ? offerUrl(o.id as OfferId) : "/contact",
                        )}
                        className={
                          o.highlight
                            ? "group inline-flex h-[3.4rem] items-center gap-4 rounded-full bg-sun py-1.5 pr-1.5 pl-6 font-semibold text-sun-foreground shadow-pill transition-transform hover:-translate-y-0.5"
                            : "group inline-flex h-[3.4rem] items-center gap-4 rounded-full bg-forest py-1.5 pr-1.5 pl-6 font-semibold text-on-dark shadow-pill transition-transform hover:-translate-y-0.5"
                        }
                      >
                        {L("Choisir cette offre")}
                        <span className="grid size-10 place-items-center rounded-full bg-leaf text-on-dark">
                          <ArrowRight
                            className="size-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </span>
                      </a>
                      {o.more ? (
                        <Link
                          to={lp(o.more.to)}
                          className={
                            o.highlight
                              ? "text-sm font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
                              : "text-sm font-semibold text-forest underline-offset-4 hover:underline"
                          }
                        >
                          {L(o.more.label)}
                        </Link>
                      ) : (
                        <a
                          href={lp(DEMO_URL)}
                          className="text-sm font-semibold text-on-dark-soft underline-offset-4 hover:text-sun hover:underline"
                        >
                          {L("Voir d'abord une démo")}
                        </a>
                      )}
                    </div>
                  </div>

                  <div
                    className={
                      o.highlight
                        ? "rounded-[1.5rem] bg-forest-deep/60 p-6 ring-1 ring-line-dark md:p-8"
                        : "rounded-[1.5rem] bg-paper p-6 ring-1 ring-border md:p-8"
                    }
                  >
                    <p className="text-sm font-semibold">{L("Fonctionnalités incluses")}</p>
                    <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                      {o.features.map((it) => (
                        <li key={it} className="flex gap-2.5 text-[0.95rem] leading-snug">
                          <span
                            aria-hidden
                            className={
                              o.highlight
                                ? "mt-2 size-1.5 shrink-0 rounded-full bg-sun"
                                : "mt-2 size-1.5 shrink-0 rounded-full bg-leaf"
                            }
                          />
                          <span className={o.highlight ? "text-on-dark" : "text-forest"}>
                            {L(it)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <dl
                      className={
                        o.highlight
                          ? "mt-7 grid gap-4 border-t border-line-dark pt-6 sm:grid-cols-3"
                          : "mt-7 grid gap-4 border-t border-border pt-6 sm:grid-cols-3"
                      }
                    >
                      {o.terms.map(([k, v]) => (
                        <div key={k}>
                          <dt
                            className={
                              o.highlight ? "text-xs text-on-dark-soft" : "text-xs text-ink-soft"
                            }
                          >
                            {L(k)}
                          </dt>
                          <dd className="mt-1 text-sm font-semibold leading-snug">{L(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bg-mist px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="mx-auto max-w-3xl text-center">
              <Eyebrow className="justify-center">{L("Services et options")}</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                {L("Complétez votre offre selon vos besoins.")}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                {L("Ces services s'ajoutent à n'importe quelle offre.")}
              </p>
            </Reveal>
            <ul className="mt-12 grid gap-3 md:grid-cols-3">
              {OPTIONS.map((s, i) => (
                <Reveal
                  as="li"
                  key={s.label}
                  delay={i * 60}
                  className="rounded-[1.4rem] bg-forest p-7 text-on-dark"
                >
                  <s.icon className="size-6 text-sun" aria-hidden />
                  <p className="mt-4 font-display text-xl">{L(s.label)}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-on-dark-soft">{L(s.text)}</p>
                </Reveal>
              ))}
            </ul>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICES.map((s, i) => (
                <Reveal
                  as="li"
                  key={s.label}
                  delay={i * 50}
                  className="rounded-[1.4rem] bg-paper p-6 ring-1 ring-border"
                >
                  <s.icon className="size-6 text-leaf" aria-hidden />
                  <p className="mt-4 font-display text-xl text-forest">{L(s.label)}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{L(s.text)}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-[88rem]">
            <Reveal className="mx-auto max-w-3xl text-center">
              <Eyebrow className="justify-center">{L("Après votre choix")}</Eyebrow>
              <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
                {L("Comment se passe la mise en place.")}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                {L(
                  "Chaque offre est proposée sur devis, selon le nombre de producteurs, la zone et les services choisis.",
                )}
              </p>
            </Reveal>
            <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {AFTER.map(([t, d], i) => (
                <Reveal
                  as="li"
                  key={t}
                  delay={i * 70}
                  className="rounded-[1.5rem] bg-mist p-6 ring-1 ring-border"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-forest font-semibold text-on-dark tabular-nums">
                    {i + 1}
                  </span>
                  <p className="mt-5 font-display text-xl text-forest">{L(t ?? "")}</p>
                  <p className="mt-1.5 leading-relaxed text-ink-soft">{L(d ?? "")}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <FinalCta
          title={bi(
            "Vous hésitez entre deux offres ? Parlons-en.",
            "Torn between two plans? Let's talk.",
          )}
        />
      </main>
      <Footer />
    </>
  );
}
