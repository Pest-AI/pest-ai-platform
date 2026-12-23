/**
 * Chiffres publics de PEST AI, utilisés sur tout le site : un seul endroit à modifier.
 * Règle du projet : seulement des chiffres réels, fournis par l'équipe, avec leur origine.
 * `source` s'affiche sous les chiffres dès qu'elle est renseignée (lot Site 3b).
 */
export const FIGURES = {
  parcels: 1964,
  hectares: 2370,
  yieldGainPercent: 37,
  /** Origine des chiffres (projet, période, mesure), à compléter par l'équipe. */
  source: "Données issues de nos déploiements au Sénégal.",
} as const;

const nf = new Intl.NumberFormat("fr-FR");
export const fmt = (n: number) => nf.format(n).replace(/\u202f|\u00a0/g, "\u00a0");
