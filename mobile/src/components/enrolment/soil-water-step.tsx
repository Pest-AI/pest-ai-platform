import { Check, ChevronDown, ChevronUp, Lock } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ChipPick, type IconLike, Label, TilePick } from "@/components/enrolment/kit";
import { StepArt, stepIcon } from "@/components/home-art";
import { SiteForm } from "@/components/site-form";
import { SoilTestForm } from "@/components/soil-test-form";
import { T } from "@/components/ui";
import { type SiteReferentials, type SiteValues, options } from "@/lib/site";
import type { SoilDraft, SoilParameter } from "@/lib/soil";
import { colors, shadow } from "@/theme";

const WATER_ICONS: Record<string, IconLike> = {
  river_canal: stepIcon("river_canal"),
  borehole: stepIcon("borehole"),
  well: stepIcon("well"),
  pond: stepIcon("pond"),
  network: stepIcon("network"),
  rain: stepIcon("rain"),
  other: stepIcon("other"),
  unknown: stepIcon("unknown"),
};
const DEFAULT_WATER = stepIcon("river_canal");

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
  const water = options(refs, "water_source").map(([v, l]) => [v, short(l), WATER_ICONS[v] ?? DEFAULT_WATER] as const);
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
        height={96}
        iconSize={38}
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
          style={[styles.measure, manual && styles.measureOn]}
        >
          <StepArt kind="manual" size={40} />
          <T style={{ fontSize: 15, fontWeight: "500", color: manual ? colors.forest : colors.ink }}>À la main</T>
          {manual ? (
            <View style={styles.tick}>
              <Check size={12} color="#fff" strokeWidth={3} />
            </View>
          ) : null}
        </Pressable>
        <View style={[styles.measure, styles.probe]} accessibilityLabel="Avec la sonde : bientôt" aria-disabled>
          <View style={{ opacity: 0.45 }}>
            <StepArt kind="probe" size={40} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Lock size={14} color="#8A9AA6" strokeWidth={2.2} />
            <T style={{ fontSize: 15, fontWeight: "500", color: "#8A9AA6" }}>Sonde : bientôt</T>
          </View>
        </View>
      </View>
      {manual ? (
        <View style={{ gap: 10 }}>
          <SoilTestForm params={soilParams} value={soil} onChange={onSoil} />
        </View>
      ) : (
        <T style={{ color: colors.muted, fontSize: 14 }}>
          Sans kit aujourd&apos;hui ? Passez : la mesure se fait plus tard depuis la fiche de la parcelle.
        </T>
      )}

      <Pressable onPress={() => setDetails(!details)} accessibilityRole="button" accessibilityState={{ expanded: details }} style={styles.more}>
        <T style={{ flex: 1, color: colors.forest, fontWeight: "500" }}>Plus de détails : aménagement, motopompe, pente, accès…</T>
        {details ? <ChevronUp size={20} color={colors.forest} /> : <ChevronDown size={20} color={colors.forest} />}
      </Pressable>
      {details ? <SiteForm refs={refs} values={site} onChange={onSite} defaultOpen /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: {
    flex: 1,
    height: 100,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadow.card,
  },
  measureOn: { backgroundColor: colors.brand50, borderColor: colors.forest },
  tick: { position: "absolute", top: 8, right: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  probe: { backgroundColor: "#EDF1EE", shadowOpacity: 0, elevation: 0 },
  more: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 4, marginTop: 4 },
});
