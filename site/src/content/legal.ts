/**
 * Textes légaux du site. Une information marquée TODO s'affiche surlignée tant qu'elle n'est pas
 * remplie. Choix du fondateur (30/12/2026) : aucun prestataire ni autre entreprise nommé sur ces
 * pages. Textes à faire relire par un juriste.
 */

/** Marqueur affiché tant qu'une information n'est pas fournie. */
export const TODO = "[à compléter]";

export const COMPANY = {
  name: "PEST AI SAS",
  form: "Société par actions simplifiée",
  rccm: "SN.STL.2026.A.3114",
  ninea: "013503893",
  address: "Cité Vauvert, Saint-Louis, Sénégal",
  email: "contact@pestai.africa",
  phone: "+221 70 666 94 38",
  director: "Thierno Bocar DIENG",
  retention: "un an à compter de leur réception, puis supprimées",
};

export const UPDATED = "30 décembre 2026";

export type LegalFact = [label: string, value: string];

/** Fiche d'identité affichée en tête des mentions légales. */
export const COMPANY_FACTS: LegalFact[] = [
  ["Raison sociale", COMPANY.name],
  ["Forme juridique", COMPANY.form],
  ["RCCM", COMPANY.rccm],
  ["NINEA", COMPANY.ninea],
  ["Siège", COMPANY.address],
  ["Téléphone", COMPANY.phone],
  ["E-mail", COMPANY.email],
  ["Directeur de la publication", COMPANY.director],
];

export type LegalSection = { title: string; paragraphs: string[] };

export const MENTIONS: LegalSection[] = [
  {
    title: "Éditeur du site",
    paragraphs: [
      `Le site pestai.africa est édité par ${COMPANY.name}, ${COMPANY.form.toLowerCase()} immatriculée au RCCM sous le numéro ${COMPANY.rccm}, NINEA ${COMPANY.ninea}.`,
      `Siège : ${COMPANY.address}. Téléphone : ${COMPANY.phone}. E-mail : ${COMPANY.email}.`,
      `Directeur de la publication : ${COMPANY.director}, CEO et cofondateur de PEST AI.`,
    ],
  },
  {
    title: "Hébergement",
    paragraphs: [
      "Le site pestai.africa et la plateforme PEST AI OS sont hébergés par des prestataires techniques professionnels, sur des infrastructures sécurisées et sauvegardées.",
      `Les coordonnées complètes de nos hébergeurs sont communiquées sur simple demande à ${COMPANY.email}.`,
    ],
  },
  {
    title: "Propriété intellectuelle",
    paragraphs: [
      `Les textes, visuels, maquettes et marques présents sur ce site appartiennent à ${COMPANY.name} ou sont utilisés avec autorisation. Toute reproduction sans accord écrit est interdite.`,
      "Les écrans présentés sur le site sont des démonstrations : les noms, chiffres, fournisseurs et partenaires financiers qui y figurent sont fictifs.",
      "Les fonds de carte et images satellite des démonstrations restent la propriété de leurs auteurs, crédités directement sur les cartes.",
    ],
  },
  {
    title: "Données personnelles",
    paragraphs: [
      "La manière dont nous traitons les informations que vous nous confiez est décrite dans notre politique de confidentialité.",
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    title: "Qui est responsable",
    paragraphs: [
      `${COMPANY.name} (${COMPANY.address}) est responsable des données collectées sur ce site. Pour toute question : ${COMPANY.email}.`,
    ],
  },
  {
    title: "Les données que nous recevons",
    paragraphs: [
      "Quand vous remplissez un formulaire (demande de démo, contact, candidature fournisseur) : nom, organisation, fonction, e-mail, téléphone, message et, pour les fournisseurs, les documents que vous joignez.",
      "Quand vous vous inscrivez à notre lettre d'information : votre adresse e-mail seulement.",
      "Quand vous visitez le site : nos hébergeurs enregistrent des données techniques (adresse IP, navigateur, pages demandées) pour faire fonctionner le site et le protéger. Les cartes de démonstration chargent leurs images depuis des services cartographiques spécialisés, qui reçoivent alors votre adresse IP.",
    ],
  },
  {
    title: "Pourquoi nous les utilisons",
    paragraphs: [
      "Pour répondre à votre demande, organiser une démonstration, étudier une candidature, assurer le suivi de la relation et, si vous vous y êtes inscrit, vous envoyer notre lettre d'information. Nous ne vendons pas vos données et ne les utilisons pas à des fins publicitaires.",
    ],
  },
  {
    title: "Qui y a accès",
    paragraphs: [
      "L'équipe PEST AI chargée de votre demande, et nos prestataires techniques (hébergement, envoi d'e-mails), dans la limite de ce qui est nécessaire. Certains de ces prestataires sont situés hors du Sénégal : vos données peuvent donc y être transférées, avec des garanties de sécurité adaptées.",
    ],
  },
  {
    title: "Combien de temps",
    paragraphs: [
      `Les demandes reçues par le site sont conservées ${COMPANY.retention}.`,
      "Votre adresse reste dans notre lettre d'information jusqu'à votre désinscription, possible à tout moment par le lien présent dans chaque envoi.",
    ],
  },
  {
    title: "Vos droits",
    paragraphs: [
      `Conformément à la loi sénégalaise n° 2008-12 du 25 janvier 2008 sur la protection des données à caractère personnel, vous pouvez accéder à vos données, les faire corriger ou supprimer, et vous opposer à leur utilisation, en écrivant à ${COMPANY.email}.`,
      "Vous pouvez aussi saisir la Commission de protection des données personnelles (CDP) du Sénégal.",
    ],
  },
  {
    title: "Cookies",
    paragraphs: [
      "Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Si cela change, cette page sera mise à jour et votre accord sera demandé quand la loi l'exige.",
    ],
  },
  {
    title: "Données de la plateforme PEST AI OS",
    paragraphs: [
      "Les données saisies dans la plateforme par les coopératives, ONG et autres organisations clientes (producteurs, parcelles, campagnes) sont traitées selon le contrat signé avec chaque organisation, et non selon cette page.",
    ],
  },
];

export const TERMS: LegalSection[] = [
  {
    title: "Objet",
    paragraphs: [
      `Ces conditions encadrent l'utilisation du site pestai.africa, édité par ${COMPANY.name}. L'utilisation de la plateforme PEST AI OS est régie par le contrat conclu avec chaque organisation cliente.`,
    ],
  },
  {
    title: "Contenu du site",
    paragraphs: [
      "Le site présente PEST AI et ses services à titre d'information. Les démonstrations et maquettes utilisent des données fictives. Nous faisons notre possible pour que les informations soient exactes et à jour, sans pouvoir le garantir en toutes circonstances.",
    ],
  },
  {
    title: "Utilisation",
    paragraphs: [
      "Vous vous engagez à ne pas perturber le fonctionnement du site, à ne pas tenter d'accéder à des parties non publiques et à ne transmettre par les formulaires que des informations exactes qui vous concernent ou que vous êtes autorisé à communiquer.",
    ],
  },
  {
    title: "Liens",
    paragraphs: [
      "Le site peut renvoyer vers d'autres sites. Nous ne sommes pas responsables de leur contenu.",
    ],
  },
  {
    title: "Droit applicable",
    paragraphs: [
      "Ces conditions sont soumises au droit sénégalais. En cas de litige, une solution amiable sera recherchée avant toute action devant les juridictions compétentes du Sénégal.",
    ],
  },
];
