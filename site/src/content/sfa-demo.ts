/**
 * Données de démonstration de l'écran SFA (système de fiabilité agricole), page Banques, IMF et assurances.
 * Toutes fictives. Rangées à part pour réutiliser la même structure quand le module sera développé
 * dans le Web OS : un portefeuille, un score expliqué et historisé, un dossier de crédit, un sinistre.
 * Principe du domaine : PEST AI informe la banque ou l'assureur, il ne décide pas à sa place.
 */

export type Band = "A" | "B" | "C" | "D";

export const BANDS: Record<Band, { label: string; min: number }> = {
  A: { label: "Très fiable", min: 80 },
  B: { label: "Fiable", min: 65 },
  C: { label: "À accompagner", min: 50 },
  D: { label: "Données insuffisantes", min: 0 },
};

export const bandOf = (score: number): Band =>
  score >= BANDS.A.min ? "A" : score >= BANDS.B.min ? "B" : score >= BANDS.C.min ? "C" : "D";

export type PortfolioRow = {
  name: string;
  agroid: string;
  coop: string;
  hectares: number;
  crop: string;
  score: number;
  /** Variation depuis la campagne précédente, en points. */
  trend: number;
};

export const PORTFOLIO: PortfolioRow[] = [
  {
    name: "Aminata Ndiaye",
    agroid: "PAI-SN-7K4M9X2Q",
    coop: "Diamel",
    hectares: 1.12,
    crop: "Riz",
    score: 74,
    trend: 6,
  },
  {
    name: "Ousmane Sow",
    agroid: "PAI-SN-3F8H2L6R",
    coop: "Diamel",
    hectares: 0.86,
    crop: "Riz",
    score: 82,
    trend: 3,
  },
  {
    name: "Fatou Gaye",
    agroid: "PAI-SN-9C2D7T1M",
    coop: "Ndombo",
    hectares: 1.4,
    crop: "Oignon",
    score: 68,
    trend: -2,
  },
  {
    name: "Ibrahima Diallo",
    agroid: "PAI-SN-5B6N8K4P",
    coop: "Ndombo",
    hectares: 2.05,
    crop: "Riz",
    score: 57,
    trend: 4,
  },
  {
    name: "Mariama Ba",
    agroid: "PAI-SN-2H7Q4W9E",
    coop: "Diamel",
    hectares: 0.64,
    crop: "Tomate",
    score: 88,
    trend: 1,
  },
  {
    name: "Cheikh Fall",
    agroid: "PAI-SN-8L1R5Y3T",
    coop: "Thiagar",
    hectares: 1.9,
    crop: "Riz",
    score: 46,
    trend: -5,
  },
];

export type Factor = { label: string; detail: string; points: number };

/** Score d'Aminata Ndiaye, expliqué : chaque facteur dit ce qu'il ajoute ou retire. */
export const SCORE = {
  name: "Aminata Ndiaye",
  agroid: "PAI-SN-7K4M9X2Q",
  score: 74,
  model: "SFA v1.3",
  computedOn: "2 octobre 2026",
  history: [
    { campaign: "Hiv. 2024", score: 58 },
    { campaign: "CSC 2025", score: 63 },
    { campaign: "Hiv. 2025", score: 68 },
    { campaign: "CSC 2026", score: 74 },
  ],
  factors: [
    {
      label: "Parcelle identifiée",
      detail: "AgroID, contour GPS contrôlé, exploitante connue",
      points: 12,
    },
    { label: "Rendements réguliers", detail: "3 campagnes pesées, de 5,4 à 6,1 t/ha", points: 10 },
    { label: "Suivi de l'agent", detail: "9 visites sur la dernière campagne", points: 6 },
    {
      label: "Problèmes traités à temps",
      detail: "2 diagnostics, traités en moins de 5 jours",
      points: 4,
    },
    { label: "Semis tardif", detail: "Campagne d'hivernage 2025 : 18 jours de retard", points: -4 },
    { label: "Zone exposée", detail: "Casier inondé 1 année sur 4 (données météo)", points: -3 },
  ] satisfies Factor[],
};

export const CREDIT_FILE = {
  name: "Aminata Ndiaye",
  member: "Membre n° 0142 · Coopérative rizicole de Diamel",
  agroid: "PAI-SN-7K4M9X2Q",
  parcel: "Casier A4 · 1,12 ha · riz irrigué",
  request: "Crédit de campagne · intrants et préparation du sol",
  campaigns: [
    { campaign: "Hivernage 2024", crop: "Riz", area: "1,12 ha", yield: "5,4 t/ha", sold: "Oui" },
    {
      campaign: "Contre-saison 2025",
      crop: "Riz",
      area: "1,12 ha",
      yield: "5,9 t/ha",
      sold: "Oui",
    },
    { campaign: "Hivernage 2025", crop: "Riz", area: "1,12 ha", yield: "5,6 t/ha", sold: "Oui" },
    {
      campaign: "Contre-saison 2026",
      crop: "Riz",
      area: "1,12 ha",
      yield: "6,1 t/ha",
      sold: "Oui",
    },
  ],
  consent:
    "Partage accepté par la productrice le 28 septembre 2026, pour cette demande uniquement.",
};

export const CLAIM = {
  parcel: "PAI-SN-8L1R5Y3T · Cheikh Fall · 1,90 ha de riz",
  event: "Inondation du casier, 12 au 14 septembre",
  rain: [
    { day: "10 sept.", mm: 4 },
    { day: "11 sept.", mm: 12 },
    { day: "12 sept.", mm: 58 },
    { day: "13 sept.", mm: 71 },
    { day: "14 sept.", mm: 39 },
    { day: "15 sept.", mm: 6 },
  ],
  timeline: [
    { date: "14 sept.", text: "Déclaration du producteur dans l'app, avec photos" },
    { date: "15 sept.", text: "Visite de constat de l'agent : 70 % de la parcelle sous l'eau" },
    { date: "15 sept.", text: "Pluies relevées sur la zone joints au dossier" },
    { date: "16 sept.", text: "Dossier transmis à l'assureur" },
  ],
};
