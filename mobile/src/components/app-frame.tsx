import type { ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";

import { FrameContext, layoutFor, useLayout } from "@/lib/layout";
import { colors } from "@/theme";

/**
 * Cadre de l'app : sur téléphone, tout l'écran ; sur tablette et ordinateur, une colonne centrée
 * à la forme d'une app mobile (jamais de barre latérale), sur un fond vert très clair.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const layout = layoutFor(width);
  const framed = layout.width < width;
  return (
    <FrameContext.Provider value={layout}>
      <View style={[styles.outside, framed && { backgroundColor: colors.brand100 }]}>
        <View style={[styles.frame, { width: layout.width }, framed && styles.framed]}>{children}</View>
      </View>
    </FrameContext.Provider>
  );
}

/**
 * Contenu d'une fenêtre modale : les modales s'ouvrent par-dessus toute la fenêtre, on les ramène
 * dans la colonne de l'app pour garder la même forme sur tablette et ordinateur.
 */
export function ModalFrame({ children }: { children: ReactNode }) {
  const layout = useLayout();
  return (
    <View style={styles.modalOutside}>
      <View style={{ flex: 1, width: "100%", maxWidth: layout.width }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outside: { flex: 1, alignItems: "center", backgroundColor: colors.surface },
  frame: { flex: 1, backgroundColor: colors.surface, overflow: "hidden" },
  framed: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.line,
    shadowColor: "#16210F",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  modalOutside: { flex: 1, alignItems: "center" },
});
