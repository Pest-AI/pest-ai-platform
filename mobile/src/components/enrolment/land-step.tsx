import { Banknote, FileText, Percent, UserRound } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { ChipPick, IconField, Label, TilePick } from "@/components/enrolment/kit";
import { stepIcon } from "@/components/home-art";
import { T } from "@/components/ui";
import { colors } from "@/theme";

import { ARRANGEMENTS, type Land, OWNERS, RENTS, TENURES } from "@/lib/land";

export { ARRANGEMENTS, EMPTY_LAND, OWNERS, RENTS, TENURES, landBody } from "@/lib/land";
export type { Arrangement, Land, Owner, Rent, Tenure } from "@/lib/land";

const OWNER_ARTS = { operator: stepIcon("owner_self"), other: stepIcon("owner_other"), unknown: stepIcon("unknown") } as const;
const ARRANGEMENT_ARTS = { rental: stepIcon("rental"), sharecropping: stepIcon("sharecropping"), loan: stepIcon("loan"), other: stepIcon("other") } as const;

/** Étape « Foncier » : propriétaire déclaré, type de droit, mode d'exploitation et contrepartie. */
export function LandStep({ value, onChange, personal }: { value: Land; onChange: (v: Land) => void; personal: boolean }) {
  const set = <K extends keyof Land>(k: K) => (v: Land[K]) => onChange({ ...value, [k]: v });
  return (
    <View style={{ gap: 10 }}>
      <Label>Propriétaire de la parcelle</Label>
      <TilePick
        label="Propriétaire de la parcelle"
        options={OWNERS.map((o) => [o.value, personal && o.personalLabel ? o.personalLabel : o.label, OWNER_ARTS[o.value]] as const)}
        value={value.owner}
        onChange={(v) => set("owner")(v)}
        columns={3}
        height={108}
        iconSize={44}
      />
      {value.owner === "other" ? (
        <IconField Icon={UserRound} label="Nom du propriétaire" placeholder="ex. Famille Diallo" value={value.ownerName} onChangeText={set("ownerName")} autoCapitalize="words" />
      ) : null}

      {value.owner !== "unknown" ? (
        <>
          <Label>Type de droit</Label>
          <ChipPick label="Type de droit" options={TENURES} value={value.tenure} onChange={(v) => v && set("tenure")(v)} clearable={false} />
        </>
      ) : null}

      {value.owner === "other" ? (
        <>
          <Label>L&apos;exploitant la cultive en</Label>
          <TilePick
            label="Mode d'exploitation"
            options={ARRANGEMENTS.map(([v, l]) => [v, l, ARRANGEMENT_ARTS[v]] as const)}
            value={value.arrangement}
            onChange={(v) => set("arrangement")(v)}
            columns={4}
            height={96}
            iconSize={38}
          />
          {value.arrangement !== "other" ? (
            <>
              <Label>Contrepartie</Label>
              <ChipPick label="Contrepartie" options={RENTS} value={value.rent} onChange={set("rent")} />
              {value.rent === "cash" ? (
                <IconField Icon={Banknote} label="Loyer par campagne (FCFA)" keyboardType="number-pad" placeholder="ex. 150 000" value={value.rentAmount} onChangeText={set("rentAmount")} maxLength={10} />
              ) : null}
              {value.rent === "harvest_share" ? (
                <IconField Icon={Percent} label="Part de la récolte (%)" keyboardType="decimal-pad" placeholder="ex. 33" value={value.rentShare} onChangeText={set("rentShare")} maxLength={5} />
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      <View style={styles.note}>
        <FileText size={18} color={colors.forest} />
        <T style={{ flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 }}>Déclaration du producteur : un document pourra la confirmer plus tard.</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.brand50, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, marginTop: 4 },
});

