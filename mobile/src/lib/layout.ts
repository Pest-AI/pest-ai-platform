/**
 * Mise en page selon l'appareil : téléphone, tablette, ordinateur.
 *
 * Partout la forme d'une app mobile : barre d'onglets en bas, une seule colonne, grandes cibles
 * tactiles, contenu en cartes. L'app vit dans un « cadre » centré dont la largeur suit l'appareil :
 * tout l'écran sur téléphone, une colonne plus large sur tablette (textes un peu plus grands),
 * une colonne de téléphone sur ordinateur, sur un fond vert très clair.
 */
import { createContext, useContext } from "react";
import { useWindowDimensions } from "react-native";

export type DeviceKind = "phone" | "tablet" | "desktop";

export type Layout = {
  /** Largeur utile : celle du cadre de l'app, pas celle de la fenêtre. */
  width: number;
  kind: DeviceKind;
  /** Agrandissement des textes (tablette : un peu plus grand, lu à bout de bras). */
  textScale: number;
};

export const TABLET_MIN = 700;
export const DESKTOP_MIN = 1100;
/** Largeur maximale du cadre de l'app selon l'appareil. */
export const FRAME_MAX: Record<DeviceKind, number> = { phone: Number.POSITIVE_INFINITY, tablet: 760, desktop: 480 };
/** Largeur maximale d'un formulaire ou d'une fiche lue d'une traite (dans le cadre). */
export const FORM_MAX = 760;
/** Espace sous le contenu des écrans à barre du bas : le bouton central dépasse de 40 points. */
export const NAV_CLEARANCE = 56;
export const PAGE_MAX = 760;

export function kindFor(windowWidth: number): DeviceKind {
  return windowWidth >= DESKTOP_MIN ? "desktop" : windowWidth >= TABLET_MIN ? "tablet" : "phone";
}

export function layoutFor(windowWidth: number): Layout {
  const kind = kindFor(windowWidth);
  return {
    width: Math.min(windowWidth, FRAME_MAX[kind]),
    kind,
    textScale: kind === "tablet" ? 1.08 : 1,
  };
}

/** Le cadre de l'app (posé à la racine) ; sans cadre, la fenêtre entière. */
export const FrameContext = createContext<Layout | null>(null);

export function useLayout(): Layout {
  const framed = useContext(FrameContext);
  const { width } = useWindowDimensions();
  return framed ?? layoutFor(width);
}

/** Colonne centrée de formulaire : à étaler dans `contentContainerStyle`. */
export const formColumn = { width: "100%", maxWidth: FORM_MAX, alignSelf: "center" } as const;
export const pageColumn = { width: "100%", maxWidth: PAGE_MAX, alignSelf: "center" } as const;
