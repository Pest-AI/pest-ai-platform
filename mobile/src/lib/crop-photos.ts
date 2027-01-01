/**
 * Photos des cultures de l'accueil (2027) : images réalistes générées par IA pour PEST AI (riz de
 * la Vallée, oignon des Niayes, tomate, maïs, parcelles vues du ciel), livrées avec l'app.
 * Choisies d'après le texte de la visite (culture citée), sinon une photo de champ.
 */
import type { ImageSourcePropType } from "react-native";

const PHOTOS = {
  riz: require("../../assets/photos/riz.jpg"),
  oignon: require("../../assets/photos/oignon.jpg"),
  tomate: require("../../assets/photos/tomate.jpg"),
  mais: require("../../assets/photos/mais.jpg"),
  champ: require("../../assets/photos/champ.jpg"),
} as const satisfies Record<string, ImageSourcePropType>;

export type PhotoKey = keyof typeof PHOTOS;

const WORDS: [RegExp, PhotoKey][] = [
  [/\briz\b|pyriculariose|paddy/i, "riz"],
  [/oignon/i, "oignon"],
  [/tomate|mildiou/i, "tomate"],
  [/ma[iï]s/i, "mais"],
];

/** Photo d'une visite : la culture citée dans son texte, sinon une photo de champ (variée par rang). */
export function photoKeyFor(text: string, index = 0): PhotoKey {
  for (const [re, key] of WORDS) if (re.test(text)) return key;
  const fallback: PhotoKey[] = ["champ", "riz", "oignon", "mais"];
  return fallback[Math.abs(index) % fallback.length] ?? "champ";
}

export function photoFor(text: string, index = 0): ImageSourcePropType {
  return PHOTOS[photoKeyFor(text, index)];
}
