/**
 * Textes légaux du site (lot Site 4A). Les informations de la société marquées TODO sont à
 * compléter par Ecliptix SAS avant la mise en ligne publique ; elles s'affichent surlignées tant
 * qu'elles ne sont pas remplies. Textes à faire relire par un juriste.
 */

/** Marqueur affiché tant qu'une information n'est pas fournie. */
export const TODO = "[à compléter]";

export const COMPANY = {
  name: "Ecliptix SAS",
  form: "Société par actions simplifiée",
  capital: TODO, // ex. « 1 000 000 FCFA »
  rccm: "SN.STL.2026.A.3114",
  ninea: "013503893",
  address: "Cité Vauvert, Saint-Louis, Sénégal",
  email: "contact@pestai.africa",
  phone: "+221 70 666 94 38",
  director: TODO, // directeur ou directrice de la publication
  retention: TODO, // durée de conservation des demandes de contact, ex. « 3 ans après le dernier échange »
};

export const UPDATED = "25 décembre 2026";

export type LegalSection = { title: string; paragraphs: string[] };

export const MENTIONS: LegalSection[] = [
  {
    title: "Éditeur du site",
    paragraphs: [
      `Le site pestai.africa est édité par ${COMPANY.name}, ${COMPANY.form.toLowerCase()} au capital de ${COMPANY.capital}, immatriculée au RCCM sous le numéro ${COMPANY.rccm}, NINEA ${COMPANY.ninea}.`,
      `Siège : ${COMPANY.address}. Téléphone : ${COMPANY.phone}. E-mail : ${COMPANY.email}.`,
      `Directeur ou directrice de la publication : ${COMPANY.director}.`,
    ],
  },
  {
    title: "Hébergement",
    paragraphs: [
      "Le site est hébergé par Vercel Inc. (États-Unis). La plateforme PEST AI OS et ses données sont hébergées par Render Services, Inc. (États-Unis).",
    ],
  },
  {
    title: "Propriété intellectuelle",
    paragraphs: [
      `Les textes, visuels, maquettes et marques présents sur ce site appartiennent à ${COMPANY.name} ou sont utilisés avec autorisation. Toute reproduction sans accord écrit est interdite.`,
      "Les écrans présentés sur le site sont des démonstrations : les noms, chiffres, fournisseurs et partenaires financiers qui y figurent sont fictifs.",
    ],
  },
  {
    title: "Crédits",
    paragraphs: [
      "Imagerie satellite © Esri, Maxar, Earthstar Geographics. Fond de plan © OpenStreetMap, © CARTO.",
      "Polices : Urbanist (licence SIL Open Font) ; TeX Gyre Adventor (licence GUST).",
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
      "Quand vous visitez le site : nos hébergeurs enregistrent des données techniques (adresse IP, navigateur, pages demandées) pour faire fonctionner le site et le protéger. Les cartes de la démonstration chargent des images depuis les serveurs d'Esri et de CARTO, qui reçoivent alors votre adresse IP.",
    ],
  },
  {
    title: "Pourquoi nous les utilisons",
    paragraphs: [
      "Pour répondre à votre demande, organiser une démonstration, étudier une candidature et assurer le suivi de la relation. Nous ne vendons pas vos données et ne les utilisons pas à des fins publicitaires.",
    ],
  },
  {
    title: "Qui y a accès",
    paragraphs: [
      "L'équipe PEST AI chargée de votre demande, et nos prestataires techniques (hébergement, envoi d'e-mails), dans la limite de ce qui est nécessaire. Ces prestataires sont situés aux États-Unis : vos données peuvent donc être transférées hors du Sénégal.",
    ],
  },
  {
    title: "Combien de temps",
    paragraphs: [`Les demandes reçues par le site sont conservées : ${COMPANY.retention}.`],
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
