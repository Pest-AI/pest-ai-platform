import type { LucideIcon } from "lucide-react-native";
import {
  ChevronDown,
  ChevronUp,
  CircleQuestionMark,
  CloudRain,
  Droplet,
  Gauge,
  Hand,
  Lock,
  PencilLine,
  Pipette,
  ShowerHead,
  WavesHorizontal,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ChipPick, Label, TilePick } from "@/components/enrolment/kit";
import { SiteForm } from "@/components/site-form";
import { SoilTestForm } from "@/components/soil-test-form";
import { T } from "@/components/ui";
import { type SiteReferentials, type SiteValues, options } from "@/lib/site";
import type { SoilDraft, SoilParameter } from "@/lib/soil";
import { colors, shadow } from "@/theme";

const WATER_ICONS: Record<string, LucideIcon> = {
  river_canal: WavesHorizontal,
  borehole: Gauge,
  well: Droplet,
  pond: Pipette,
  network: ShowerHead,
  rain: CloudRain,
  other: Hand,
  unknown: CircleQuestionMark,
};

/** « Hollaldé (argileux de cuvette) » → « Hollaldé » : la parenthèse reste dans le détail. */
export const short = (label: string) => label.replace(/\s*\(.*\)\s*$/, "");

/**
 * Étape « Sol et eau » (lot 19F) : source d'eau en tuiles, arrosage et sol en pastilles, puis
 * la mesure du sol (à la main maintenant, avec la sonde au lot 18). Le détail complet du site
 * reste accessible plus bas.
 */
export function SoilWaterStep({
  refs,
  site,
  onSite,
  soilParams,
  soil,
  onSoil,
}: {
  refs: SiteReferentials | null;
  site: SiteValues;
  onSite: (v: SiteValues) => void;
  soilParams: SoilParameter[] | null;
  soil: SoilDraft;
  onSoil: (v: SoilDraft) => void;
}) {
  const measured = Object.values(soil.values).some((v) => v.trim());
  const [manual, setManual] = useState(measured);
  const [details, setDetails] = useState(false);
  const set = (field: string) => (v: string) => onSite({ ...site, [field]: v });
  const water = options(refs, "water_source").map(([v, l]) => [v, short(l), WATER_ICONS[v] ?? Droplet] as const);
  const irrigation = options(refs, "irrigation_method").map(([v, l]) => [v, short(l)] as const);
  const soilTypes = options(refs, "soil_local_type").map(([v, l]) => [v, short(l)] as const);

  if (!refs) return <T style={{ color: colors.muted }}>Chargement des listes… (réseau requis une première fois)</T>;
  return (
    <View style={{ gap: 10 }}>
      <Label>Eau</Label>
      <TilePick
        label="Source d'eau"
        options={water}
        value={site.water_source ?? ""}
        onChange={(v) => set("water_source")(site.water_source === v ? "" : v)}
        columns={4}
        height={72}
      />
      <Label>Arrosage</Label>
      <ChipPick label="Mode d'irrigation" options={irrigation} value={site.irrigation_method ?? ""} onChange={set("irrigation_method")} height={40} />
      <Label>Sol</Label>
      <ChipPick label="Type de sol" options={soilTypes} value={site.soil_local_type ?? ""} onChange={set("soil_local_type")} height={40} />

      <Label>Mesure du sol</Label>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable
          onPress={() => setManual(!manual)}
          accessibilityRole="button"
          accessibilityState={{ expanded: manual }}
          style={[styles.measure, manual && { backgroundColor: colors.forest }]}
        >
          <PencilLine size={20} color={manual ? "#fff" : colors.forest} strokeWidth={2} />
          <T style={{ fontSize: 15, fontWeight: "700", color: manual ? "#fff" : colors.forest }}>À la main</T>
        </Pressable>
        <View style={[styles.measure, styles.probe]} accessibilityLabel="Avec la sonde : bientôt" aria-disabled>
          <Lock size={16} color="#8A9AA6" strokeWidth={2.2} />
          <T style={{ fontSize: 15, fontWeight: "700", color: "#8A9AA6" }}>Sonde : bientôt</T>
        </View>
      </View>
      {manual ? (
        <View style={{ gap: 10 }}>
          <SoilTestForm params={soilParams} value={soil} onChange={onSoil} />
        </View>
      ) : (
        <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }}>
          Sans kit aujourd&apos;hui ? Passez : la mesure se fait plus tard depuis la fiche de la parcelle.
        </T>
      )}

      <Pressable onPress={() => setDetails(!details)} accessibilityRole="button" accessibilityState={{ expanded: details }} style={styles.more}>
        <T style={{ flex: 1, color: colors.forest, fontWeight: "700" }}>Plus de détails : aménagement, motopompe, pente, accès…</T>
        {details ? <ChevronUp size={20} color={colors.forest} /> : <ChevronDown size={20} color={colors.forest} />}
      </Pressable>
      {details ? <SiteForm refs={refs} values={site} onChange={onSite} defaultOpen /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: {
    flex: 1,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...shadow.card,
  },
  probe: { backgroundColor: "#EDF1EE", shadowOpacity: 0, elevation: 0 },
  more: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 4, marginTop: 4 },
});
