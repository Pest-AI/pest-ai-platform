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
  surface: "#F3F6F4",
  subtle: "#EDF2EF",
  line: "#E2E8E4",
  lineStrong: "#C9D4CE",
  ink: "#0F1F17",
  muted: "#5A6872",
  brand50: "#E8F4EA",
  brand100: "#D3EAD7",
  success: "#2F7D37",
  warning: "#8A5A00",
  warningBg: "#FFF5DB",
  danger: "#B42318",
  dangerBg: "#FDECEA",
} as const;

/**
 * Polices : Questrial (version libre de Century Gothic, comme le Web OS) et JetBrains Mono.
 * Questrial n'a qu'une graisse : le gras est obtenu par `fontWeight`.
 */
export const fonts = {
  sans: "Questrial_400Regular",
  mono: "JetBrainsMono_500Medium",
} as const;

export const radius = { sm: 10, md: 14, lg: 18, xl: 24 } as const;

/** Ombre légère des cartes (relief discret, lisible au soleil). */
export const shadow = {
  card: {
    shadowColor: "#0F1F17",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
} as const;
