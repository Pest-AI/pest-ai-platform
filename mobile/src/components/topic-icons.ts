import type { LucideIcon } from "lucide-react-native";
import { Bug, CircleHelp, Droplets, Package, Wheat } from "lucide-react-native";

/** Icône de chaque sujet de demande d'aide (lot 20D). */
export const TOPIC_ICONS: Record<string, LucideIcon> = { plant: Bug, water: Droplets, inputs: Package, harvest: Wheat, other: CircleHelp };
