/**
 * Charte de l'app mobile (2027, direction artistique « météo et champs ») : vert émeraude profond
 * pour l'en-tête, l'action principale et la navigation active ; vert menthe pour les chiffres et la
 * progression sur fond vert ; or pour le soleil et les accents. Fond gris neutre très clair, cartes
 * blanches sans bordure marquée, ombres douces. Texte foncé et gris soutenu, lisibles au soleil :
 * contrastes du texte ≥ 4,5:1 (WCAG AA). Les noms des clés ne changent pas.
 */
export const colors = {
  forest: "#00623A",
  forestHover: "#004E2E",
  /** Vert le plus foncé : fond des dégradés d'en-tête. */
  deep: "#004E2E",
  leaf: "#1F8A55",
  /** Vert menthe : barres de progression et chiffres sur fond vert. */
  lime: "#A6E3C4",
  gold: "#F5B400",
  goldSoft: "#FFF3D1",
  night: "#1B1D1C",
  canvas: "#FFFFFF",
  surface: "#EFF0EF",
  subtle: "#E7E9E8",
  line: "#E4E6E5",
  lineStrong: "#C8CDCA",
  ink: "#1B1D1C",
  muted: "#5E6662",
  brand50: "#E4F3EB",
  brand100: "#C7E6D5",
  success: "#108A4E",
  warning: "#7A5300",
  warningBg: "#FFF3D1",
  /** Texte clair sur le vert émeraude (sous-titres de l'en-tête). */
  onForestMuted: "#CFE8DB",
  /** Repères de gravité (lot 19). */
  orange: "#B4440E",
  orangeBg: "#FDEBDC",
  info: "#1F6FB0",
  infoBg: "#E3F0FA",
  danger: "#B9381A",
  dangerBg: "#FCE9E3",
} as const;

/**
 * Polices (2027) : Outfit, livrée avec l'app (licence SIL Open Font License, paquet
 * @expo-google-fonts/outfit), en cinq graisses : légère (300), normale, moyenne (500),
 * demi-grasse (600) et grasse (700 et plus). `T` choisit la famille d'après le `fontWeight`.
 */
export const fonts = {
  light: "Outfit_300Light",
  sans: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  bold: "Outfit_600SemiBold",
  heavy: "Outfit_700Bold",
  mono: "JetBrainsMono_500Medium",
} as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, xxl: 36 } as const;

/** Ombre légère des cartes (relief discret, lisible au soleil). */
export const shadow = {
  card: {
    shadowColor: "#1B1D1C",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;
