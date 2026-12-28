import {
  Building2,
  ClipboardCheck,
  Landmark,
  Smartphone,
  Sprout,
  type LucideIcon,
} from "lucide-react";

/**
 * Les cinq outils de PEST AI OS, tels qu'ils existent aujourd'hui : la vitrine du haut de la
 * page Produit et les sections détaillées puisent dans la même liste. Les écrans sont de vraies
 * captures de l'espace de démonstration (données fictives).
 */

export type Screen = { src: string; alt: string };

export type Space = {
  id: string;
  tab: string;
  icon: LucideIcon;
  audience: string;
  title: string;
  lead: string;
  device: "phone" | "laptop";
  screens: Screen[];
  highlights: string[];
  features: string[];
};

const shot = (name: string) => `/images/film/app/${name}.webp`;

export const SPACES: Space[] = [
  {
    id: "espace-agent",
    tab: "App agent",
    icon: Smartphone,
    audience: "Pour les agents terrain",
    title: "L'application de l'agent terrain",
    lead: "L'outil de collecte au champ : il enrôle, mesure, observe et suit chaque parcelle, même sans réseau.",
    device: "phone",
    screens: [
      {
        src: shot("app-agent-accueil"),
        alt: "Accueil de l'agent : producteurs, parcelles, priorités du jour",
      },
      { src: shot("app-trace-fin"), alt: "Contour de la parcelle relevé au GPS" },
      { src: shot("app-sol-resultat"), alt: "Résultat des mesures du sol et recommandations" },
    ],
    highlights: [
      "Enrôlement du producteur et tracé GPS de la parcelle",
      "Mesures du sol au kit de terrain, avec recommandations",
      "Fonctionne sans réseau, synchronisation automatique",
    ],
    features: [
      "Enrôlement en étapes : identité, accords, foncier, sol et eau ; AgroID et QR code à la fin.",
      "Contour relevé en marchant ou coin par coin, contrôlé (surface, précision, chevauchement).",
      "Visites et observations avec photos, étapes de l'itinéraire technique cochées pour chaque cycle.",
      "Diagnostic photo des maladies et ravageurs, revu par les agronomes.",
      "Réponses vocales aux producteurs et priorités du jour selon le risque.",
      "Connexion par code PIN ; téléphone ou tablette Android.",
    ],
  },
  {
    id: "espace-producteur",
    tab: "App producteur",
    icon: Sprout,
    audience: "Pour les producteurs",
    title: "L'application du producteur",
    lead: "Le compagnon de campagne du producteur : très peu de texte, de grandes icônes et Fary qui lit les conseils en wolof.",
    device: "phone",
    screens: [
      {
        src: shot("app-accueil"),
        alt: "Accueil du producteur : météo, conseils du jour, raccourcis",
      },
      { src: shot("app-conseils"), alt: "Conseils du jour lus par Fary" },
      { src: shot("app-recolte"), alt: "Déclaration de récolte" },
    ],
    highlights: [
      "Conseils du jour lus à voix haute par Fary, en wolof",
      "Diagnostic photo et demande d'aide vocale à son agent",
      "Déclaration de récolte, confirmée par l'agent",
    ],
    features: [
      "Météo du jour, stade de la culture et étape de l'itinéraire en cours.",
      "Conseils de l'agent, de l'agronome et de la coopérative, lus par Fary.",
      "Diagnostic photo : la réponse arrive après validation par un agronome.",
      "Demande d'aide en message vocal, réponse de l'agent en vocal.",
      "Déclaration de récolte et des travaux faits, confirmée par l'agent avant de compter.",
      "Carte AgroID avec QR code, connexion par numéro de téléphone et code PIN.",
    ],
  },
  {
    id: "espace-cooperative",
    tab: "Coopérative",
    icon: Building2,
    audience: "Pour les gérants de coopérative",
    title: "L'espace de la coopérative",
    lead: "Le poste de pilotage de la campagne : où en est chaque étape, chaque parcelle, chaque producteur.",
    device: "laptop",
    screens: [
      {
        src: shot("web-accueil"),
        alt: "Accueil de la coopérative : étapes de la campagne et actions à faire",
      },
      { src: shot("web-itineraires"), alt: "Suivi des itinéraires techniques par parcelle" },
    ],
    highlights: [
      "Campagne en étapes chronométrées, de l'ouverture au bilan",
      "Carte des parcelles par spéculation et fiches AgroID",
      "Suivi terrain : demandes d'aide, diagnostics, récoltes à confirmer",
    ],
    features: [
      "Tableau de bord de la campagne : étape en cours, retards, ce qu'il faut faire maintenant.",
      "Carte satellite des parcelles, filtrée par culture, avec la fiche AgroID de chacune.",
      "Producteurs, parcelles et cycles ; itinéraires techniques suivis étape par étape.",
      "Suivi terrain réuni : demandes d'aide, diagnostics, observations, récoltes à confirmer.",
      "Rapports de campagne et exports Excel ; import d'un registre existant.",
    ],
  },
  {
    id: "espace-agronome",
    tab: "Agronome",
    icon: ClipboardCheck,
    audience: "Pour l'équipe agronomique",
    title: "L'espace de l'agronome",
    lead: "Là où l'expertise humaine garde la main : chaque diagnostic et chaque référence passent par un agronome.",
    device: "laptop",
    screens: [
      {
        src: shot("web-ia"),
        alt: "Diagnostic photo avec la proposition de l'IA, en attente de l'agronome",
      },
      { src: shot("web-ia-valide"), alt: "Diagnostic validé, prêt à partir vers le producteur" },
    ],
    highlights: [
      "Validation des diagnostics proposés par l'IA",
      "Base de connaissances et référentiels de la Vallée",
      "Liste « À faire » rangée par urgence",
    ],
    features: [
      "Proposition de l'IA avec ses arguments et ses confusions possibles ; l'agronome retient, corrige ou rejette.",
      "Conduite à tenir par gravité ; produits phytosanitaires seulement après sa validation.",
      "Base de connaissances : ravageurs, maladies, carences, par culture et par zone.",
      "Référentiels : itinéraires techniques, calendriers culturaux, variétés, rendements de référence.",
      "Coopératives suivies et alertes, rangées par urgence.",
    ],
  },
  {
    id: "espace-ong",
    tab: "ONG et bailleurs",
    icon: Landmark,
    audience: "Pour les ONG et les programmes",
    title: "L'espace programme des ONG",
    lead: "Le suivi-évaluation de bout en bout, calculé à partir du terrain, jusqu'au rapport du bailleur.",
    device: "laptop",
    screens: [
      {
        src: shot("web-ong-accueil"),
        alt: "Vue d'ensemble d'un programme : coopératives, surfaces, indicateurs",
      },
      {
        src: shot("web-ong-rapport"),
        alt: "Aperçu du rapport au bailleur, figé et exportable en PDF",
      },
    ],
    highlights: [
      "Cadre de résultats calculé chaque nuit depuis le terrain",
      "Carte des coopératives et alertes par zone",
      "Rapport au bailleur figé, exporté en PDF et Excel",
    ],
    features: [
      "Vue d'ensemble du programme et fiche de chaque coopérative accompagnée.",
      "Indicateurs calculés (départ, jalons, cible) et indicateurs déclarés avec justificatif, validés par un collègue.",
      "Carte des coopératives, risques et alertes par zone, alertes par e-mail.",
      "Parcelles visibles seulement si la coopérative autorise le partage détaillé.",
      "Rapport au bailleur figé à sa date, export PDF et Excel.",
    ],
  },
];

/** Les mêmes textes en anglais (lus avec `useDict(SPACES_EN)`). */
export const SPACES_EN: Record<string, string> = {
  "App agent": "Agent app",
  "Pour les agents terrain": "For field agents",
  "L'application de l'agent terrain": "The field agent app",
  "L'outil de collecte au champ : il enrôle, mesure, observe et suit chaque parcelle, même sans réseau.":
    "The field data collection tool: it enrols, measures, observes and follows each plot, even without a network.",
  "Accueil de l'agent : producteurs, parcelles, priorités du jour":
    "Agent home: farmers, plots, today's priorities",
  "Contour de la parcelle relevé au GPS": "Plot boundary mapped by GPS",
  "Résultat des mesures du sol et recommandations": "Soil measurement results and recommendations",
  "Enrôlement du producteur et tracé GPS de la parcelle": "Farmer enrolment and GPS plot mapping",
  "Mesures du sol au kit de terrain, avec recommandations":
    "Soil measurements with the field kit, with recommendations",
  "Fonctionne sans réseau, synchronisation automatique": "Works offline, syncs automatically",
  "Enrôlement en étapes : identité, accords, foncier, sol et eau ; AgroID et QR code à la fin.":
    "Step-by-step enrolment: identity, consents, land, soil and water; AgroID and QR code at the end.",
  "Contour relevé en marchant ou coin par coin, contrôlé (surface, précision, chevauchement).":
    "Boundary recorded by walking or corner by corner, then checked (area, accuracy, overlap).",
  "Visites et observations avec photos, étapes de l'itinéraire technique cochées pour chaque cycle.":
    "Visits and observations with photos, crop plan steps ticked off for each cycle.",
  "Diagnostic photo des maladies et ravageurs, revu par les agronomes.":
    "Photo diagnosis of diseases and pests, reviewed by agronomists.",
  "Réponses vocales aux producteurs et priorités du jour selon le risque.":
    "Voice replies to farmers and daily priorities based on risk.",
  "Connexion par code PIN ; téléphone ou tablette Android.": "PIN login; Android phone or tablet.",
  "App producteur": "Farmer app",
  "Pour les producteurs": "For farmers",
  "L'application du producteur": "The farmer app",
  "Le compagnon de campagne du producteur : très peu de texte, de grandes icônes et Fary qui lit les conseils en wolof.":
    "The farmer's season companion: very little text, large icons, and Fary reading advice aloud in Wolof.",
  "Accueil du producteur : météo, conseils du jour, raccourcis":
    "Farmer home: weather, today's advice, shortcuts",
  "Conseils du jour lus par Fary": "Today's advice read by Fary",
  "Déclaration de récolte": "Harvest report",
  "Conseils du jour lus à voix haute par Fary, en wolof":
    "Today's advice read aloud by Fary, in Wolof",
  "Diagnostic photo et demande d'aide vocale à son agent":
    "Photo diagnosis and voice requests for help to their agent",
  "Déclaration de récolte, confirmée par l'agent": "Harvest report, confirmed by the agent",
  "Météo du jour, stade de la culture et étape de l'itinéraire en cours.":
    "Today's weather, crop stage and current step of the crop plan.",
  "Conseils de l'agent, de l'agronome et de la coopérative, lus par Fary.":
    "Advice from the agent, the agronomist and the cooperative, read by Fary.",
  "Diagnostic photo : la réponse arrive après validation par un agronome.":
    "Photo diagnosis: the answer arrives after an agronomist has validated it.",
  "Demande d'aide en message vocal, réponse de l'agent en vocal.":
    "Requests for help by voice message, with the agent replying by voice.",
  "Déclaration de récolte et des travaux faits, confirmée par l'agent avant de compter.":
    "Reporting of harvests and work done, confirmed by the agent before it counts.",
  "Carte AgroID avec QR code, connexion par numéro de téléphone et code PIN.":
    "AgroID card with QR code, login with phone number and PIN.",
  Coopérative: "Cooperative",
  "Pour les gérants de coopérative": "For cooperative managers",
  "L'espace de la coopérative": "The cooperative workspace",
  "Le poste de pilotage de la campagne : où en est chaque étape, chaque parcelle, chaque producteur.":
    "The season's control room: where every step, every plot and every farmer stands.",
  "Accueil de la coopérative : étapes de la campagne et actions à faire":
    "Cooperative home: season steps and actions to take",
  "Suivi des itinéraires techniques par parcelle": "Crop plan tracking by plot",
  "Campagne en étapes chronométrées, de l'ouverture au bilan":
    "The season in timed steps, from opening to final review",
  "Carte des parcelles par spéculation et fiches AgroID":
    "Map of plots by crop, with AgroID profiles",
  "Suivi terrain : demandes d'aide, diagnostics, récoltes à confirmer":
    "Field follow-up: help requests, diagnoses, harvests to confirm",
  "Tableau de bord de la campagne : étape en cours, retards, ce qu'il faut faire maintenant.":
    "Season dashboard: current step, delays, what to do now.",
  "Carte satellite des parcelles, filtrée par culture, avec la fiche AgroID de chacune.":
    "Satellite map of plots, filtered by crop, with each plot's AgroID profile.",
  "Producteurs, parcelles et cycles ; itinéraires techniques suivis étape par étape.":
    "Farmers, plots and cycles; crop plans followed step by step.",
  "Suivi terrain réuni : demandes d'aide, diagnostics, observations, récoltes à confirmer.":
    "All field follow-up in one place: help requests, diagnoses, observations, harvests to confirm.",
  "Rapports de campagne et exports Excel ; import d'un registre existant.":
    "Season reports and Excel exports; import of an existing register.",
  Agronome: "Agronomist",
  "Pour l'équipe agronomique": "For the agronomy team",
  "L'espace de l'agronome": "The agronomist workspace",
  "Là où l'expertise humaine garde la main : chaque diagnostic et chaque référence passent par un agronome.":
    "Where human expertise stays in charge: every diagnosis and every reference goes through an agronomist.",
  "Diagnostic photo avec la proposition de l'IA, en attente de l'agronome":
    "Photo diagnosis with the AI's suggestion, awaiting the agronomist",
  "Diagnostic validé, prêt à partir vers le producteur":
    "Validated diagnosis, ready to go to the farmer",
  "Validation des diagnostics proposés par l'IA": "Validation of AI-suggested diagnoses",
  "Base de connaissances et référentiels de la Vallée":
    "Knowledge base and references for the Valley",
  "Liste « À faire » rangée par urgence": "“To do” list sorted by urgency",
  "Proposition de l'IA avec ses arguments et ses confusions possibles ; l'agronome retient, corrige ou rejette.":
    "The AI's suggestion with its reasoning and possible confusions; the agronomist accepts, corrects or rejects it.",
  "Conduite à tenir par gravité ; produits phytosanitaires seulement après sa validation.":
    "Recommended action by severity; crop protection products only after the agronomist's validation.",
  "Base de connaissances : ravageurs, maladies, carences, par culture et par zone.":
    "Knowledge base: pests, diseases, deficiencies, by crop and by area.",
  "Référentiels : itinéraires techniques, calendriers culturaux, variétés, rendements de référence.":
    "References: crop plans, crop calendars, varieties, reference yields.",
  "Coopératives suivies et alertes, rangées par urgence.":
    "Cooperatives followed and alerts, sorted by urgency.",
  "ONG et bailleurs": "NGOs and donors",
  "Pour les ONG et les programmes": "For NGOs and programmes",
  "L'espace programme des ONG": "The NGO programme workspace",
  "Le suivi-évaluation de bout en bout, calculé à partir du terrain, jusqu'au rapport du bailleur.":
    "End-to-end monitoring and evaluation, calculated from field data, all the way to the donor report.",
  "Vue d'ensemble d'un programme : coopératives, surfaces, indicateurs":
    "Programme overview: cooperatives, areas, indicators",
  "Aperçu du rapport au bailleur, figé et exportable en PDF":
    "Preview of the donor report, locked and exportable to PDF",
  "Cadre de résultats calculé chaque nuit depuis le terrain":
    "Results framework calculated every night from field data",
  "Carte des coopératives et alertes par zone": "Map of cooperatives and alerts by area",
  "Rapport au bailleur figé, exporté en PDF et Excel":
    "Locked donor report, exported to PDF and Excel",
  "Vue d'ensemble du programme et fiche de chaque coopérative accompagnée.":
    "Programme overview and a profile for each supported cooperative.",
  "Indicateurs calculés (départ, jalons, cible) et indicateurs déclarés avec justificatif, validés par un collègue.":
    "Calculated indicators (baseline, milestones, target) and reported indicators with evidence, validated by a colleague.",
  "Carte des coopératives, risques et alertes par zone, alertes par e-mail.":
    "Map of cooperatives, risks and alerts by area, email alerts.",
  "Parcelles visibles seulement si la coopérative autorise le partage détaillé.":
    "Plots visible only if the cooperative allows detailed sharing.",
  "Rapport au bailleur figé à sa date, export PDF et Excel.":
    "Donor report locked at its date, PDF and Excel export.",
};
