import { useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback } from "react";
import { Platform } from "react-native";

import { colors } from "@/theme";

/**
 * Barre d'état du téléphone (heure, réseau, batterie) : blanche sur les écrans à haut vert, noire
 * ailleurs. Sur le web (app installée sous Android), la couleur de la barre du navigateur suit.
 */
export type BarTone = "light" | "dark";

/** Ce que veut l'écran au premier plan : l'écran de lancement le rend en s'effaçant. */
let screenTone: BarTone = "dark";
export function screenStatusBar(): BarTone {
  return screenTone;
}

export function applyStatusBar(tone: BarTone) {
  setStatusBarStyle(tone, true);
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute("content", tone === "light" ? colors.forest : colors.surface);
  }
}

/** Écran à haut vert : icônes blanches tant qu'il est au premier plan, noires en le quittant. */
export function useLightStatusBar() {
  useFocusEffect(
    useCallback(() => {
      screenTone = "light";
      applyStatusBar("light");
      return () => {
        screenTone = "dark";
        applyStatusBar("dark");
      };
    }, []),
  );
}

/** Même chose, à poser dans la bande verte d'un écran (ne dessine rien). */
export function StatusLight() {
  useLightStatusBar();
  return null;
}
