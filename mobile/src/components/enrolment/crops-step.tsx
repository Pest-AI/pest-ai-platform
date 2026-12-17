import { View } from "react-native";

import { Chips, MultiChips } from "@/components/chips";
import { DateField } from "@/components/date-field";
import { Card, T } from "@/components/ui";
import { SEASONS } from "@/lib/agriculture";
import { type CropPlan, togglePlan, updatePlan } from "@/lib/crop-intents";
import { colors } from "@/theme";

const SEASON_OPTIONS = (["rainy", "cold_dry", "hot_dry"] as const).map((k) => [k, SEASONS[k] ?? k] as const);

/**
 * Cultures prévues sur la parcelle (lot 16) : plusieurs possibles (riz en hivernage, oignon
 * en contre-saison…). Saison et semis prévu facultatifs. Le cycle de culture, créé ensuite,
 * précisera l'unité cultivée.
 */
export function CropsStep({
  crops,
  value,
  onChange,
}: {
  crops: { code: string; name_fr: string }[] | null;
  value: CropPlan[];
  onChange: (plans: CropPlan[]) => void;
}) {
  if (!crops) {
    return (
      <Card>
        <T style={{ color: colors.muted }}>Chargement des cultures… (il faut avoir ouvert l&apos;app une fois avec le réseau)</T>
      </Card>
    );
  }
  const name = (code: string) => crops.find((c) => c.code === code)?.name_fr ?? code;
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <T style={{ fontSize: 14, fontWeight: "700" }}>Quelles cultures sont prévues ?</T>
        <MultiChips
          label="Cultures prévues"
          options={crops.map((c) => [c.code, c.name_fr] as const)}
          value={value.map((p) => p.crop)}
          onChange={(codes) => {
            let next = value.filter((p) => codes.includes(p.crop));
            for (const code of codes) if (!next.some((p) => p.crop === code)) next = togglePlan(next, code);
            onChange(next);
          }}
        />
      </Card>
      {value.map((p) => (
        <Card key={p.crop} style={{ gap: 10 }}>
          <T style={{ fontSize: 15, fontWeight: "700" }}>{name(p.crop)}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>Saison (facultatif)</T>
          <Chips
            label={`Saison pour ${name(p.crop)}`}
            options={SEASON_OPTIONS}
            value={p.season as (typeof SEASON_OPTIONS)[number][0] | ""}
            onChange={(season) => onChange(updatePlan(value, p.crop, { season }))}
            clearable
          />
          <T style={{ color: colors.muted, fontSize: 13 }}>Semis prévu, même approximatif (facultatif)</T>
          <DateField label={`Semis prévu pour ${name(p.crop)}`} value={p.sowing} onChange={(sowing) => onChange(updatePlan(value, p.crop, { sowing }))} />
        </Card>
      ))}
    </View>
  );
}
