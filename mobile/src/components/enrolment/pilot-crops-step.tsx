import type { LucideIcon } from "lucide-react-native";
import { Carrot, Cherry, Flame, Leaf, Salad, Sprout, Wheat } from "lucide-react-native";
import { useMemo } from "react";
import { View } from "react-native";

import { ChipPick, Label, SoonTiles, TilePick } from "@/components/enrolment/kit";
import { T } from "@/components/ui";
import type { CropPlan } from "@/lib/crop-intents";
import { SOON_CROPS, commonSowing, pilotCrops, setSowing, sowingMonths, toggleCrop } from "@/lib/pilot-crops";
import { colors } from "@/theme";

export const CROP_ICONS: Record<string, LucideIcon> = { rice: Wheat, onion: Sprout, tomato: Cherry, maize: Wheat, chili: Flame };
const SOON_ICONS: LucideIcon[] = [Salad, Leaf, Sprout, Carrot];

/**
 * Cultures prévues (lot 19F) : les cinq cultures du pilote en tuiles (plusieurs possibles),
 * quatre autres grisées « bientôt », puis le mois de semis prévu (la saison en découle).
 */
export function PilotCropsStep({
  crops,
  value,
  onChange,
}: {
  crops: { code: string; name_fr: string }[] | null;
  value: CropPlan[];
  onChange: (plans: CropPlan[]) => void;
}) {
  const months = useMemo(() => sowingMonths(new Date(), 4), []);
  const pilot = pilotCrops(crops);
  const sowing = commonSowing(value);
  return (
    <View style={{ gap: 10 }}>
      {crops ? null : <T style={{ color: colors.muted, fontWeight: "700" }}>Cultures gardées sur le téléphone indisponibles : ouvrez l&apos;app une fois avec le réseau.</T>}
      <TilePick
        label="Cultures prévues"
        options={pilot.map((c) => [c.code, c.name, CROP_ICONS[c.code] ?? Sprout] as const)}
        value={value.map((p) => p.crop)}
        onChange={(code) => onChange(toggleCrop(value, code))}
        columns={3}
        height={86}
        check
      />
      <SoonTiles items={SOON_CROPS.map((name, i) => [name, SOON_ICONS[i] ?? Sprout] as const)} />
      {value.length ? (
        <>
          <Label>Semis prévu</Label>
          <ChipPick
            label="Mois du semis prévu"
            options={months.map((m) => [m.value, m.label] as const)}
            value={sowing}
            onChange={(v) => onChange(setSowing(value, v))}
          />
        </>
      ) : null}
    </View>
  );
}
