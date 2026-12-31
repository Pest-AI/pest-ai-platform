import { ChevronDown, ChevronUp, Droplets, Layers, Route } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Chips } from "@/components/chips";
import { Field, Input, T } from "@/components/ui";
import {
  ACCESS_FIELDS,
  FIELD_LABELS,
  SOIL_FIELDS,
  type SiteReferentials,
  type SiteValues,
  WATER_FIELDS,
  options,
} from "@/lib/site";
import { colors } from "@/theme";

const SCHEMES_WITH_NAME = ["saed_large", "piv", "private"];

/** Section repliable (sol, eau, accès) : même en-tête que les autres sections de l'app. */
function FoldSection({
  title,
  Icon,
  filled,
  children,
  defaultOpen,
}: {
  title: string;
  Icon: typeof Droplets;
  filled: number;
  children: React.ReactNode;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={styles.section}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[styles.head, open && styles.headOpen]}
      >
        <View style={styles.icon}>
          <Icon size={20} color={colors.forest} strokeWidth={2.1} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 18, fontWeight: "600" }} accessibilityRole="header">
            {title}
          </T>
          <T style={{ color: filled ? colors.success : colors.muted, fontSize: 13 }}>{filled ? `${filled} renseigné${filled > 1 ? "s" : ""}` : "Facultatif"}</T>
        </View>
        {open ? <ChevronUp size={20} color={colors.muted} /> : <ChevronDown size={20} color={colors.muted} />}
      </Pressable>
      {open ? <View>{children}</View> : null}
    </View>
  );
}

/**
 * Sol, eau et irrigation, accès (J18d). Tout est facultatif ; « Ne sait pas » est une réponse.
 * Toucher une valeur choisie la retire.
 */
export function SiteForm({
  refs,
  values,
  onChange,
  defaultOpen = false,
  showEvidence = true,
}: {
  refs: SiteReferentials | null;
  values: SiteValues;
  onChange: (v: SiteValues) => void;
  defaultOpen?: boolean;
  showEvidence?: boolean;
}) {
  const set = (field: string) => (v: string) => onChange({ ...values, [field]: v });
  const count = (fields: readonly string[]) => fields.filter((f) => values[f]).length;
  const anyOther = Object.values(values).includes("other");

  if (!refs) {
    return <T style={{ color: colors.muted }}>Chargement des listes sol et eau… (réseau requis)</T>;
  }

  const fieldBlock = (field: string, i: number) => (
    <Field key={field} first={i === 0} label={FIELD_LABELS[field] ?? field}>
      <Chips label={FIELD_LABELS[field] ?? field} options={options(refs, field)} value={values[field] ?? ""} onChange={set(field)} clearable />
      {field === "scheme_type" && SCHEMES_WITH_NAME.includes(values.scheme_type ?? "") ? (
        <Input
          accessibilityLabel="Nom du périmètre"
          placeholder="Périmètre, casier ou maille (ex. PIV de Guédé, casier 3)"
          value={values.scheme_name ?? ""}
          onChangeText={set("scheme_name")}
        />
      ) : null}
    </Field>
  );

  return (
    <View style={{ gap: 12 }}>
      <FoldSection title="Eau et irrigation" Icon={Droplets} filled={count(WATER_FIELDS)} defaultOpen={defaultOpen}>
        {WATER_FIELDS.map(fieldBlock)}
      </FoldSection>
      <FoldSection title="Sol" Icon={Layers} filled={count(SOIL_FIELDS)} defaultOpen={defaultOpen}>
        {SOIL_FIELDS.map(fieldBlock)}
      </FoldSection>
      <FoldSection title="Accès" Icon={Route} filled={count(ACCESS_FIELDS) + (values.distance_to_village_km ? 1 : 0)} defaultOpen={false}>
        {ACCESS_FIELDS.map(fieldBlock)}
        <Field label="Distance au village (km)">
          <Input
            accessibilityLabel="Distance au village en kilomètres"
            keyboardType="decimal-pad"
            placeholder="ex. 2,5"
            value={values.distance_to_village_km ?? ""}
            onChangeText={set("distance_to_village_km")}
            maxLength={5}
          />
        </Field>
      </FoldSection>
      {anyOther ? (
        <View style={{ gap: 6 }}>
          <T style={styles.label}>Précisez « Autre »</T>
          <Input accessibilityLabel="Précision pour Autre" value={values.other_detail ?? ""} onChangeText={set("other_detail")} />
        </View>
      ) : null}
      {showEvidence ? (
        <View style={{ gap: 6 }}>
          <T style={styles.label}>Ces informations sont</T>
          <Chips
            label="Niveau de preuve"
            options={(refs.evidence ?? []).filter((e) => e.value !== "measured").map((e) => [e.value, e.label] as const)}
            value={values.evidence ?? "declared"}
            onChange={(v) => onChange({ ...values, evidence: v || "declared" })}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: "600" },
  section: { backgroundColor: colors.canvas, borderRadius: 24, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 14 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  headOpen: { paddingBottom: 14, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.subtle },
  icon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
