/**
 * Test du poste « Finance & Operations Assistant » (page cachée /recrutement/finance).
 * Ce fichier part dans le navigateur : il ne contient AUCUNE bonne réponse.
 * Le corrigé et la notation sont côté serveur (src/server/recrutement/finance-key.ts).
 * Toutes les données sont fictives.
 */

export type Choice = { id: string; label: string };

export type McqStep = {
  kind: "mcq";
  id: string;
  seconds: number;
  prompt: string;
  choices: Choice[];
};

export type BudgetStep = {
  kind: "budget";
  id: "budget";
  seconds: number;
  intro: string;
  questions: { id: string; label: string; type: "number" | "line"; unit?: string }[];
};

export type ReceiptsStep = {
  kind: "receipts";
  id: "justificatifs";
  seconds: number;
  intro: string;
  items: { id: string; label: string }[];
  verdicts: Choice[];
};

export type OpenStep = {
  kind: "open";
  id: string;
  seconds: number;
  title: string;
  prompt: string;
  hint: string;
  maxLength: number;
};

export type TestStep = McqStep | BudgetStep | ReceiptsStep | OpenStep;

export const TEST_VERSION = "finance-2027-01";

export const MCQ_STEPS: McqStep[] = [
  {
    kind: "mcq",
    id: "q1",
    seconds: 75,
    prompt:
      "Une ligne budgétaire prévoit 4 800 $. 3 600 $ ont été dépensés. Quel est le taux d'exécution de cette ligne ?",
    choices: [
      { id: "a", label: "133 %" },
      { id: "b", label: "25 %" },
      { id: "c", label: "75 %" },
      { id: "d", label: "80 %" },
    ],
  },
  {
    kind: "mcq",
    id: "q2",
    seconds: 75,
    prompt:
      "Pour qu'un bailleur accepte une dépense, que doit contenir au minimum la pièce justificative ?",
    choices: [
      { id: "a", label: "Seulement le montant payé" },
      { id: "b", label: "La date, le montant, le nom du fournisseur et l'objet de la dépense" },
      { id: "c", label: "La signature de la personne qui a reçu l'argent, rien d'autre" },
      { id: "d", label: "Une photo du produit acheté" },
    ],
  },
  {
    kind: "mcq",
    id: "q3",
    seconds: 75,
    prompt:
      "Le budget du projet est en dollars, avec un taux fixé à 1 $ = 600 FCFA. Une dépense de 90 000 FCFA représente :",
    choices: [
      { id: "a", label: "1 500 $" },
      { id: "b", label: "15 $" },
      { id: "c", label: "540 $" },
      { id: "d", label: "150 $" },
    ],
  },
  {
    kind: "mcq",
    id: "q4",
    seconds: 60,
    prompt: "Dans Excel (version française), quelle formule additionne les cellules B2 à B10 ?",
    choices: [
      { id: "a", label: "=SOMME(B2:B10)" },
      { id: "b", label: "=TOTAL(B2-B10)" },
      { id: "c", label: "=AJOUTER(B2;B10)" },
      { id: "d", label: "=B2+B10" },
    ],
  },
  {
    kind: "mcq",
    id: "q5",
    seconds: 75,
    prompt: "À quoi sert un rapprochement bancaire ?",
    choices: [
      { id: "a", label: "À calculer les impôts de l'année" },
      { id: "b", label: "À préparer les salaires du mois" },
      { id: "c", label: "À construire le budget de l'année suivante" },
      {
        id: "d",
        label: "À vérifier que le relevé de la banque et les écritures de l'entreprise concordent",
      },
    ],
  },
  {
    kind: "mcq",
    id: "q6",
    seconds: 75,
    prompt: "Quelle est la bonne façon de gérer une petite caisse ?",
    choices: [
      { id: "a", label: "Payer de sa poche et se rembourser en fin de mois" },
      {
        id: "b",
        label: "Noter chaque sortie avec son justificatif et faire un point régulier du solde",
      },
      { id: "c", label: "Ne demander un justificatif qu'au-dessus de 5 000 FCFA" },
      { id: "d", label: "Laisser chaque agent gérer sa part comme il l'entend" },
    ],
  },
  {
    kind: "mcq",
    id: "q7",
    seconds: 75,
    prompt:
      "Un bailleur finance une ligne « transport ». L'équipe veut l'utiliser pour acheter une imprimante. Que faut-il faire ?",
    choices: [
      { id: "a", label: "Acheter : c'est le même budget global" },
      { id: "b", label: "Répartir la dépense sur plusieurs lignes pour qu'elle passe inaperçue" },
      { id: "c", label: "Demander l'accord écrit du bailleur avant l'achat" },
      { id: "d", label: "Acheter et l'expliquer dans le rapport final" },
    ],
  },
];

export const BUDGET_TABLE = {
  title: "Projet pilote fictif : budget du trimestre (en dollars)",
  rows: [
    { line: "Indemnités des agents", budget: 2400, spent: 2400 },
    { line: "Transport", budget: 900, spent: 1080 },
    { line: "Formation", budget: 600, spent: 450 },
    { line: "SMS aux producteurs", budget: 300, spent: 120 },
    { line: "Matériel", budget: 800, spent: 760 },
  ],
} as const;

export const BUDGET_STEP: BudgetStep = {
  kind: "budget",
  id: "budget",
  seconds: 360,
  intro:
    "Lis le tableau, puis réponds aux cinq questions. Tu peux utiliser une calculatrice (pas d'autre aide).",
  questions: [
    { id: "b1", label: "Total des dépenses du trimestre", type: "number", unit: "$" },
    {
      id: "b2",
      label: "Taux d'exécution global du budget (arrondi à l'unité)",
      type: "number",
      unit: "%",
    },
    { id: "b3", label: "Quelle ligne dépasse son budget ?", type: "line" },
    {
      id: "b4",
      label: "De combien cette ligne dépasse-t-elle son budget ?",
      type: "number",
      unit: "$",
    },
    {
      id: "b5",
      label: "Ce dépassement représente quel pourcentage du budget de la ligne ?",
      type: "number",
      unit: "%",
    },
  ],
};

export const RECEIPTS_STEP: ReceiptsStep = {
  kind: "receipts",
  id: "justificatifs",
  seconds: 240,
  intro:
    "Pour chaque dépense présentée au bailleur, choisis si la pièce est acceptable telle quelle, à compléter, ou à refuser.",
  items: [
    {
      id: "j1",
      label:
        "Facture de carburant datée, avec le cachet de la station, 25 000 FCFA, au nom du projet.",
    },
    { id: "j2", label: "Papier écrit à la main : « transport 15 000 », sans date ni nom." },
    {
      id: "j3",
      label:
        "Capture d'écran d'un paiement Wave de 40 000 FCFA à un agent, sans fiche d'indemnité ni objet.",
    },
    { id: "j4", label: "Facture d'un restaurant pour l'anniversaire d'un membre de l'équipe." },
    {
      id: "j5",
      label: "Facture de 12 téléphones alors que le budget en prévoit 2, sans accord du bailleur.",
    },
    {
      id: "j6",
      label: "Facture d'achat de SMS chez l'opérateur, datée, au nom de l'entreprise.",
    },
  ],
  verdicts: [
    { id: "ok", label: "Acceptable" },
    { id: "complete", label: "À compléter" },
    { id: "refuse", label: "À refuser" },
  ],
};

export const OPEN_STEPS: OpenStep[] = [
  {
    kind: "open",
    id: "logistique",
    seconds: 300,
    title: "Un cas d'organisation",
    prompt:
      "Le 5 du mois, deux agents de terrain doivent recevoir leur indemnité de 120 000 FCFA chacun. L'un est à Podor et n'a pas de compte bancaire. Le compte du projet ne contient que 150 000 FCFA, et le virement du bailleur est attendu dans 10 jours. Que fais-tu, dans quel ordre, et que dis-tu à ton responsable ?",
    hint: "Quelques lignes suffisent. On regarde ton bon sens, pas la longueur.",
    maxLength: 2000,
  },
  {
    kind: "open",
    id: "email",
    seconds: 300,
    title: "Un message à écrire",
    prompt:
      "Une coopérative partenaire n'a pas envoyé la facture de location de salle (60 000 FCFA) pour la réunion du 12. Sans cette facture, la dépense ne peut pas être justifiée auprès du bailleur. Écris le message de relance que tu enverrais au responsable de la coopérative.",
    hint: "5 à 8 lignes, poli et précis.",
    maxLength: 2000,
  },
  {
    kind: "open",
    id: "motivation",
    seconds: 180,
    title: "Pour finir",
    prompt: "En trois phrases, pourquoi ce poste chez PEST AI t'intéresse-t-il ?",
    hint: "Sois toi-même : il n'y a pas de bonne réponse.",
    maxLength: 800,
  },
];

/** Durée totale indicative, en minutes. */
export const TOTAL_MINUTES = Math.round(
  [...MCQ_STEPS, BUDGET_STEP, RECEIPTS_STEP, ...OPEN_STEPS].reduce((s, q) => s + q.seconds, 0) / 60,
);
