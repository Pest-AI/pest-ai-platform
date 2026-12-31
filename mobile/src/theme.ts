/**
 * Charte de l'app mobile, version « terrain d'abord » (2027, maquettes Figma V2) : vert forêt pour
 * l'action principale et la navigation active, vert tilleul pour la progression sur fond vert, or
 * pour les accents (badges, attente). Fonds clairs légèrement verts, cartes blanches. Texte foncé et
 * gris assez soutenu pour être lu au soleil : contrastes du texte ≥ 4,5:1 (WCAG AA).
 * Les noms des clés ne changent pas : tous les écrans prennent les nouvelles couleurs d'un coup.
 */
export const colors = {
  forest: "#2F5A1E",
  forestHover: "#23441A",
  /** Vert le plus foncé : fond des dégradés d'en-tête. */
  deep: "#23441A",
  leaf: "#4E8A2C",
  /** Vert tilleul : barres de progression et chiffres sur fond vert. */
  lime: "#B5DB7C",
  gold: "#F5B400",
  goldSoft: "#FFF2CC",
  night: "#16210F",
  canvas: "#FFFFFF",
  surface: "#F3F6EF",
  subtle: "#EAF0E3",
  line: "#D8E0CF",
  lineStrong: "#C2CEB6",
  ink: "#16210F",
  muted: "#55624F",
  brand50: "#EAF3DE",
  brand100: "#D3E6C0",
  success: "#3F7A22",
  warning: "#7A5300",
  warningBg: "#FFF2CC",
  /** Texte clair sur le vert forêt (sous-titres de l'en-tête). */
  onForestMuted: "#D9EBC8",
  /** Repères de gravité (lot 19). */
  orange: "#B4440E",
  orangeBg: "#FDEBDC",
  info: "#1F6FB0",
  infoBg: "#E3F0FA",
  danger: "#B9381A",
  dangerBg: "#FCE9E3",
} as const;

/**
 * Polices (2027) : Manrope, livrée avec l'app (licence SIL Open Font License, paquet
 * @expo-google-fonts/manrope), en quatre graisses : normale, moyenne (500), demi-grasse (600)
 * et grasse (700 et plus). `T` choisit la bonne famille d'après le `fontWeight` du style.
 */
export const fonts = {
  sans: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  bold: "Manrope_600SemiBold",
  heavy: "Manrope_700Bold",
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
