/**
 * Chiffres publics de PEST AI, utilisés sur tout le site : un seul endroit à modifier.
 * Règle du projet : seulement des chiffres réels, fournis par l'équipe. Leur origine n'est pas
 * affichée sur le site (décision du 25/12/2026) ; l'équipe la garde pour répondre aux questions.
 */
export const FIGURES = {
  parcels: 1964,
  hectares: 2370,
  yieldGainPercent: 37,
} as const;

const nf = new Intl.NumberFormat("fr-FR");
export const fmt = (n: number) => nf.format(n).replace(/\u202f|\u00a0/g, "\u00a0");
