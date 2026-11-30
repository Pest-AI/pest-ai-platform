/**
 * Charte PEST AI — direction artistique « Sillon » (refonte du 30/11).
 *
 * Deux couleurs de marque, chacune avec un rôle clair :
 * - la forêt structure (en-têtes, navigation, boutons principaux) ;
 * - l'or signale ce qui compte (action centrale « Enrôler », AgroID, progression).
 * Fond vert très pâle (jamais crème), cartes blanches. Texte ≥ 4,5:1 (WCAG AA) ;
 * l'or n'est jamais utilisé pour du texte sur fond clair (texte forêt sur fond or : 6,8:1).
 */
export const colors = {
  // Marque
  forest: "#184429",
  forestHover: "#22593A",
  deep: "#0D2A1B",
  leaf: "#3A9442",
  gold: "#E8AA17",
  goldDeep: "#B9830A",
  goldSoft: "#FCF1D2",
  // Surfaces
  canvas: "#FFFFFF",
  surface: "#F1F5F0",
  subtle: "#E8EFE8",
  line: "#DFE7DF",
  lineStrong: "#C5D2C6",
  // Texte
  ink: "#10231A",
  muted: "#5B6B62",
  onDark: "#FFFFFF",
  onDarkMuted: "rgba(255,255,255,0.72)",
  // Teintes
  brand50: "#E6F2E7",
  brand100: "#CFE6D2",
  night: "#0B1929",
  // États
  success: "#2B7A34",
  warning: "#8A5A00",
  warningBg: "#FFF3D6",
  danger: "#B42318",
  dangerBg: "#FDECEA",
} as const;

/**
 * Police : Urbanist, géométrique comme la Century Gothic de la charte, mais avec de vraies
 * graisses (la Questrial n'en avait qu'une). JetBrains Mono : AgroID et chiffres.
 */
export const fonts = {
  sans: "Urbanist_500Medium",
  mono: "JetBrainsMono_500Medium",
} as const;

export const weightFamily: Record<string, string> = {
  normal: "Urbanist_500Medium",
  "400": "Urbanist_500Medium",
  "500": "Urbanist_500Medium",
  "600": "Urbanist_600SemiBold",
  "700": "Urbanist_700Bold",
  bold: "Urbanist_700Bold",
  "800": "Urbanist_800ExtraBold",
  "900": "Urbanist_800ExtraBold",
};

/** Échelle typographique (rapport ~1,2) : 12 · 14 · 16 · 19 · 23 · 28 · 34. */
export const type = {
  caption: 12,
  small: 14,
  body: 16,
  lead: 19,
  title: 23,
  display: 28,
  hero: 34,
} as const;

/** Rayons : petits contrôles, cartes, grandes surfaces. */
export const radius = { sm: 10, md: 14, lg: 20, xl: 28 } as const;

/** Relief : discret pour les cartes, plus marqué pour ce qui flotte (barre, bouton central). */
export const shadow = {
  card: {
    shadowColor: "#0D2A1B",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  float: {
    shadowColor: "#0D2A1B",
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;
