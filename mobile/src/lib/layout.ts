/**
 * Mise en page selon l'écran : téléphone, tablette (agents), ordinateur.
 * L'app garde partout les codes d'une app mobile : navigation à icônes, grandes cibles tactiles,
 * contenu en cartes ; sur grand écran, la barre d'onglets devient un rail latéral et le contenu
 * passe en colonnes.
 */
import { useWindowDimensions } from "react-native";

export type Layout = {
  width: number;
  kind: "phone" | "tablet" | "desktop";
  /** Rail de navigation à gauche (tablette et ordinateur) au lieu de la barre du bas. */
  rail: boolean;
  /** Rail avec libellés à côté des icônes (ordinateur). */
  railExpanded: boolean;
  /** Colonnes pour les grilles de cartes. */
  columns: number;
};

export const TABLET_MIN = 700;
export const DESKTOP_MIN = 1100;
/** Largeur maximale d'un formulaire ou d'une fiche lue d'une traite. */
export const FORM_MAX = 760;
/** Largeur maximale des écrans principaux. */
export const PAGE_MAX = 1240;

export function layoutFor(width: number): Layout {
  const kind = width >= DESKTOP_MIN ? "desktop" : width >= TABLET_MIN ? "tablet" : "phone";
  return {
    width,
    kind,
    rail: kind !== "phone",
    railExpanded: kind === "desktop",
    columns: kind === "desktop" ? 3 : kind === "tablet" ? 2 : 1,
  };
}

export function useLayout(): Layout {
  const { width } = useWindowDimensions();
  return layoutFor(width);
}

/** Colonne centrée de formulaire : à étaler dans `contentContainerStyle`. */
export const formColumn = { width: "100%", maxWidth: FORM_MAX, alignSelf: "center" } as const;
export const pageColumn = { width: "100%", maxWidth: PAGE_MAX, alignSelf: "center" } as const;
