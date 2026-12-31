/**
 * Type d'une priorité, dit avec une icône et une couleur (app agent V2) : maladie, demande
 * d'aide, travaux en retard, contour à vérifier. Partagé par l'accueil, les producteurs, la
 * carte et la fiche de parcelle, pour que l'agent retrouve partout les mêmes repères.
 */
import { Bug, Footprints, Inbox, Sprout } from "lucide-react-native";

import type { Priority } from "@/lib/round";
import { colors } from "@/theme";

export const KIND: Record<string, { Icon: typeof Bug; label: string; fg: string; bg: string }> = {
  diagnostic: { Icon: Bug, label: "Maladie", fg: colors.danger, bg: colors.dangerBg },
  help: { Icon: Inbox, label: "Demande d'aide", fg: colors.info, bg: colors.infoBg },
  itinerary: { Icon: Sprout, label: "Travaux en retard", fg: colors.warning, bg: colors.warningBg },
  parcel: { Icon: Footprints, label: "Contour à vérifier", fg: colors.forest, bg: colors.brand50 },
};

export const kindOf = (r: Pick<Priority, "kind">) => KIND[r.kind] ?? KIND.parcel!;

/** Priorités qui signalent un problème (maladie, demande) : la couche « Alertes ». */
export const isAlert = (r: Pick<Priority, "kind" | "level">) => r.kind === "diagnostic" || r.kind === "help" || r.level === "critical";
