/**
 * Charte PEST AI — direction « Moderne » (validée le 30/11, piste D).
 *
 * La terre au centre (carte et contours réels des parcelles), le reste en retrait :
 * - fond presque blanc, surfaces blanches séparées par des filets fins (pas d'ombres partout) ;
 * - le vert forêt porte les actions ; le vert profond, la carte AgroID et la navigation active ;
 * - l'or n'apparaît que sur l'AgroID, le bouton « Enrôler » et l'étape en cours.
 * Texte ≥ 4,5:1 (WCAG AA) ; jamais d'or pour du texte sur fond clair.
 */
export const colors = {
  // Marque
  forest: "#1C4A31",
  forestHover: "#245C3D",
  deep: "#0D2A1B",
  leaf: "#2F9E55",
  gold: "#E8AA17",
  goldDeep: "#B9830A",
  goldSoft: "#FCF1D6",
  // Surfaces
  canvas: "#FFFFFF",
  surface: "#F6F7F5",
  subtle: "#EEF1EC",
  line: "#E4E8E3",
  lineStrong: "#D5DBD4",
  // Texte
  ink: "#0F1A14",
  muted: "#66736B",
  onDark: "#FFFFFF",
  onDarkMuted: "#AFC2B5",
  // Teintes
  brand50: "#E3F2E7",
  brand100: "#CFE6D6",
  night: "#0B1929",
  // Fond de carte (contours dessinés hors ligne)
  mapGround: "#6B7246",
  mapField: "#7C7A4C",
  // États
  success: "#1C6B3A",
  warning: "#8A5A00",
  warningBg: "#FCF1D6",
  danger: "#B42318",
  dangerBg: "#FDECEA",
} as const;

/** Une seule famille : Geist (graisses réelles 400 à 700), Geist Mono pour les AgroID. */
export const fonts = {
  sans: "Geist_500Medium",
  mono: "GeistMono_500Medium",
} as const;

export const weightFamily: Record<string, string> = {
  normal: "Geist_400Regular",
  "400": "Geist_400Regular",
  "500": "Geist_500Medium",
  "600": "Geist_600SemiBold",
  "700": "Geist_700Bold",
  bold: "Geist_700Bold",
  "800": "Geist_700Bold",
  "900": "Geist_700Bold",
};

/** Échelle typographique : 12,5 · 14 · 16 · 18 · 22 · 28 · 32. */
export const type = {
  caption: 12.5,
  small: 14,
  body: 16,
  lead: 18,
  title: 22,
  display: 28,
  hero: 32,
} as const;

/** Approche des titres : serrée, comme les grandes apps (−0,03 em à 32 px). */
export const tracking = { hero: -1, display: -0.8, title: -0.4, lead: -0.2 } as const;

/** Rayons : contrôles, cartes, feuilles et grandes surfaces. */
export const radius = { sm: 12, md: 14, lg: 18, xl: 22 } as const;

/**
 * Relief : les cartes posées n'ont qu'un filet (`card` ajoute la bordure) ;
 * seul ce qui flotte au-dessus de la carte ou du contenu a une ombre (`float`).
 */
export const shadow = {
  card: { borderWidth: 1, borderColor: "#E4E8E3" },
  float: {
    shadowColor: "#0F1A14",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;
