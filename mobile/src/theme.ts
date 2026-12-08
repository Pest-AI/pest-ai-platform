/** Charte PEST AI OS (mêmes couleurs et polices que le Web OS, maquette AI Studio). */
/**
 * Équilibre (J21) : fond neutre clair, cartes blanches, vert forêt pour l'action principale et
 * la navigation active, vert feuille pour les réussites et la progression, or réservé aux
 * accents (badges, éléments à remarquer). Contrastes du texte ≥ 4,5:1 (WCAG AA).
 */
export const colors = {
  forest: "#184429",
  forestHover: "#22593A",
  leaf: "#3A9442",
  gold: "#E8AA17",
  goldSoft: "#FFF4D6",
  night: "#0B1929",
  canvas: "#FFFFFF",
  surface: "#F4F8F5",
  subtle: "#EDF2EF",
  line: "#E2E8E4",
  lineStrong: "#C9D4CE",
  ink: "#0B1929",
  muted: "#4A5B69",
  brand50: "#E8F4EA",
  brand100: "#D3EAD7",
  success: "#2F7D37",
  warning: "#8A5A00",
  warningBg: "#FDF1D4",
  /** Texte clair sur le vert forêt (sous-titres de l'en-tête). */
  onForestMuted: "#CFE3D4",
  /** Repères de gravité (lot 19). */
  orange: "#C2410C",
  orangeBg: "#FDEBDC",
  info: "#2F7ED8",
  infoBg: "#E4EFFB",
  danger: "#B42318",
  dangerBg: "#FDE8E6",
} as const;

/**
 * Polices (lot 19) : Century Gothic quand l'appareil l'a (navigateur), sinon TeX Gyre Adventor,
 * sa version libre (licence GUST, voir assets/fonts/LICENCE.md), en deux graisses. Le gras passe
 * par la famille `bold` : `T` la choisit tout seul pour un `fontWeight` de 600 ou plus.
 */
export const fonts = {
  sans: "PestGothic",
  bold: "PestGothicBold",
  mono: "JetBrainsMono_500Medium",
} as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, xxl: 36 } as const;

/** Ombre légère des cartes (relief discret, lisible au soleil). */
export const shadow = {
  card: {
    shadowColor: "#0B1929",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
} as const;
