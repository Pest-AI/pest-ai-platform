import {
  Bug,
  Check,
  CircleDashed,
  CircleDot,
  CircleOff,
  Droplets,
  Grid2x2,
  Leaf,
  Maximize2,
  NotebookPen,
  PencilLine,
  Sparkles,
  Sprout,
  TrendingDown,
} from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Pill } from "@/components/agent-ui";
import { GestureRow, gestures } from "@/components/diag-ui";
import { IconField, TilePick, type TileOption } from "@/components/enrolment/kit";
import { CardHead, SheetButton, SheetCard } from "@/components/sheet-ui";
import { Alert, T } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import {
  FIELD_EXTENTS,
  FIELD_SIGNS,
  type FieldExtent,
  type FieldReportDraft,
  type FieldSign,
  isEmptyReport,
  reportLabel,
  reportPayload,
  toggleSign,
} from "@/lib/field-report";
import { submit as submitOp } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { colors, radius } from "@/theme";

type Diag = components["schemas"]["Diagnostic"];

const SIGN_ICONS: Record<FieldSign, TileOption<FieldSign>[2]> = {
  spots: CircleDot,
  yellowing: Leaf,
  wilting: TrendingDown,
  holes: CircleDashed,
  insects: Bug,
  rot: CircleOff,
  stunted: Sprout,
  water: Droplets,
};
const EXTENT_ICONS: Record<FieldExtent, TileOption<FieldExtent>[2]> = { few: Sprout, patch: Grid2x2, large: Maximize2 };
const SIGN_OPTIONS = FIELD_SIGNS.map(([c, l]) => [c, l, SIGN_ICONS[c]] as const);
/** Libellés courts des tuiles (le libellé complet reste dans le relevé). */
const EXTENT_SHORT: Record<FieldExtent, string> = { few: "Quelques plantes", patch: "Une tache", large: "Grande partie" };
const EXTENT_OPTIONS = FIELD_EXTENTS.map(([c]) => [c, EXTENT_SHORT[c], EXTENT_ICONS[c]] as const);

/** ADR-0013 : gestes sans produit sous le seuil, en attendant l'agronome. */
export function PrecautionCard({ precaution }: { precaution: NonNullable<Diag["precaution"]> }) {
  const fromBase = precaution.source === "base";
  return (
    <SheetCard>
      <CardHead
        art="shield"
        title="Gestes de prudence"
        hint="En attendant l'agronome, sans produit"
      />
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
        <Pill
          label={fromBase ? "Base PEST AI validée" : "Proposé par l'IA · à confirmer"}
          tone={fromBase ? "success" : "warning"}
          Icon={fromBase ? Check : Sparkles}
        />
        <Pill label="Sans produit" tone="forest" />
      </View>
      <View>
        {gestures(precaution.advice).map((g, i) => (
          <GestureRow key={`${i}-${g}`} text={g} Icon={Check} first={i === 0} />
        ))}
      </View>
      <T style={styles.small}>
        Le problème n&apos;est pas encore sûr : ces gestes limitent les dégâts sans risque. L&apos;agronome donnera le traitement.
      </T>
    </SheetCard>
  );
}

/** « Ce que j'ai vu » : signes, étendue et note, envoyés à l'agronome (aussi hors ligne). */
export function FieldReportCard({
  d,
  workspace,
  onSaved,
  onExpired,
}: {
  d: Diag;
  workspace: string;
  onSaved: () => void;
  onExpired: () => void;
}) {
  const saved = d.field_report;
  const [editing, setEditing] = useState(!saved);
  const [draft, setDraft] = useState<FieldReportDraft>(() => ({
    signs: (saved?.signs.map((s) => s.code) ?? []) as FieldSign[],
    extent: (saved?.extent ?? "") as FieldExtent | "",
    note: saved?.note ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);

  async function send() {
    if (isEmptyReport(draft)) return setError("Cochez au moins un signe, l'étendue ou écrivez une note.");
    setBusy(true);
    setError(null);
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "diagnostic_field_report",
        params: { diagnostic: d.id },
        payload: reportPayload(draft),
        label: reportLabel(draft),
      });
      setEditing(false);
      if (sent.kind === "applied") onSaved();
      else setQueued(true);
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing && (saved || queued)) {
    const signs = queued ? draft.signs.map((c) => FIELD_SIGNS.find(([s]) => s === c)?.[1] ?? c) : (saved?.signs.map((s) => s.label) ?? []);
    const extent = queued ? FIELD_EXTENTS.find(([c]) => c === draft.extent)?.[1] : saved?.extent_label;
    const note = queued ? draft.note.trim() : saved?.note;
    return (
      <SheetCard>
        <CardHead
          art="notes"
          title="Ce que j'ai vu"
          hint={queued ? "Gardé sur le téléphone, part au retour du réseau" : "Transmis à l'agronome"}
          right={<Pill label={queued ? "En attente" : "Envoyé"} tone={queued ? "warning" : "success"} />}
        />
        {signs.length ? (
          <View style={styles.chips}>
            {signs.map((s) => (
              <View key={s} style={styles.chip}>
                <T style={styles.chipText}>{s}</T>
              </View>
            ))}
          </View>
        ) : null}
        {extent ? <T style={{ fontWeight: "600" }}>Étendue : {extent.toLowerCase()}</T> : null}
        {note ? <T style={styles.note}>« {note} »</T> : null}
        <SheetButton label="Modifier" icon={<PencilLine size={18} color={colors.forest} />} onPress={() => setEditing(true)} />
      </SheetCard>
    );
  }

  return (
    <SheetCard>
      <CardHead art="notes" title="Ce que j'ai vu" hint="Aidez l'agronome : il ne voit que les photos" />
      {error ? <Alert>{error}</Alert> : null}
      <T style={styles.label}>Signes dans le champ</T>
      <TilePick
        label="Signes dans le champ"
        options={SIGN_OPTIONS}
        value={draft.signs}
        onChange={(c) => setDraft((x) => ({ ...x, signs: toggleSign(x.signs, c) }))}
        columns={2}
        height={64}
        check
      />
      <T style={styles.label}>Combien de plantes ?</T>
      <TilePick
        label="Étendue dans le champ"
        options={EXTENT_OPTIONS}
        value={draft.extent}
        onChange={(c) => setDraft((x) => ({ ...x, extent: x.extent === c ? "" : c }))}
        columns={3}
        height={84}
      />
      <IconField
        Icon={NotebookPen}
        label="Autre chose (facultatif)"
        placeholder="Ex. : surtout au bord du canal"
        value={draft.note}
        onChangeText={(note) => setDraft((x) => ({ ...x, note }))}
        multiline
        maxLength={2000}
      />
      <SheetButton label="Envoyer à l'agronome" tone="primary" onPress={() => void send()} busy={busy} />
    </SheetCard>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  label: { fontSize: 14, fontWeight: "600", color: colors.muted, marginBottom: -6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderRadius: radius.lg, backgroundColor: colors.brand50, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.forest },
  note: { fontStyle: "italic", lineHeight: 21 },
});
