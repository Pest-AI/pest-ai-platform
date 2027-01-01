import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle, CalendarDays, ChevronLeft, CloudUpload, Gauge, History, Lock, PencilLine, Sprout } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { DateField } from "@/components/date-field";
import { ChipPick, IconField, Label } from "@/components/enrolment/kit";
import { Alert, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { shortDate, todayIso } from "@/lib/agriculture";
import { loadFieldParcel } from "@/lib/field-data";
import { cachedGet } from "@/lib/offline-cache";
import { useLiveFix } from "@/lib/gps-track";
import { formColumn } from "@/lib/layout";
import { submit as submitOp } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { useSiteReferentials } from "@/lib/site";
import { DEPTHS, EMPTY_SOIL, type SoilDraft, type SoilTest, checkSoil, formatSoilValue, lastKitModel, rememberKitModel, soilBody } from "@/lib/soil";
import { daysBetween, measuredAt } from "@/lib/soil-evolution";
import { colors, fonts, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

/**
 * Mesurer le sol d'une parcelle (lot 19F, maquette « Mesure du sol ») : à la main avec le kit
 * (la sonde connectée arrive au lot 18), puis les recommandations tout de suite. Sans réseau,
 * la mesure part plus tard et les recommandations s'affichent sur la fiche après l'envoi.
 */
export default function SoilTestScreen() {
  const { id, agroid, nom } = useLocalSearchParams<{ id: string; agroid?: string; nom?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refs = useSiteReferentials(workspace);
  const params = refs?.soil_parameters ?? null;
  const [draft, setDraft] = useState<SoilDraft>(EMPTY_SOIL);
  const [name, setName] = useState(nom ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  // Date du relevé (calendrier) : aujourd'hui par défaut, jamais dans le futur.
  const [day, setDay] = useState(todayIso());
  // Relevé précédent : ses valeurs s'affichent sous chaque case pour comparer à la saisie.
  const [previous, setPrevious] = useState<SoilTest | null>(null);
  const { fix } = useLiveFix(!queued && status === "signedIn");

  useEffect(() => {
    void lastKitModel().then((m) => m && setDraft((d) => (d.device ? d : { ...d, device: m })));
  }, []);
  useEffect(() => {
    if (!workspace || !id || id.startsWith("@op:")) return;
    cachedGet<SoilTest[]>(api, `/api/v1/parcels/${id}/soil-tests/`, { workspace })
      .then((r) => setPrevious(r.data[0] ?? null))
      .catch(() => undefined);
  }, [workspace, id]);
  useEffect(() => {
    if (nom || !workspace || !id) return;
    loadFieldParcel(api, workspace, id)
      .then((p) => setName(p.local_name || p.agroid || ""))
      .catch(() => undefined);
  }, [nom, workspace, id]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const kit = params?.filter((p) => p.kit) ?? [];
  const prevOf = (code: string) => {
    const v = previous?.values.find((x) => x.parameter === code);
    return v ? formatSoilValue(v.value, v.unit) : null;
  };
  const check = params ? checkSoil(kit, draft) : null;
  const blocked = !check || !check.filled || Object.keys(check.errors).length > 0;

  async function save() {
    if (!params || !id) return;
    // Position de la mesure si le GPS est précis (≤ 25 m).
    const body = soilBody(params, draft, fix && fix.accuracy <= 25 ? fix.position : null, measuredAt(day));
    if (!body) return;
    setError(null);
    setBusy(true);
    try {
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "soil_test",
        params: { parcel: id },
        payload: body,
        label: `Mesure du sol · ${name || agroid || "parcelle en attente d'envoi"}`,
      });
      void rememberKitModel(draft.device);
      if (sent.kind === "applied" && !id.startsWith("@op:")) {
        router.replace({ pathname: "/parcelles/sol-resultat", params: { id, nom: name } });
      } else {
        setQueued(true);
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : réessayez dès que le réseau revient (les valeurs restent à l'écran).");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas de mesurer le sol de cette parcelle.");
      else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  if (queued) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 24, paddingTop: insets.top + 60, alignItems: "center", gap: 14 }}>
        <View style={styles.badge}>
          <CloudUpload size={34} color={colors.forest} />
        </View>
        <T style={{ fontSize: 22, fontWeight: "700", textAlign: "center" }}>Mesure gardée sur le téléphone</T>
        <T style={{ color: colors.muted, textAlign: "center", fontWeight: "700", lineHeight: 20 }}>
          Pas de réseau : elle partira toute seule. Les recommandations s&apos;afficheront sur la fiche de la parcelle après l&apos;envoi.
        </T>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={[styles.cta, { alignSelf: "stretch" }]}>
          <T style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>Retour à la fiche</T>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
        <StatusLight />
        <View style={[formColumn, { gap: 14 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => router.back()} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.title} accessibilityRole="header">
                Mesure du sol
              </T>
              <T style={styles.sub} numberOfLines={1}>
                {name || agroid || "Parcelle"}
              </T>
            </View>
          </View>
          <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Façon de mesurer">
            <View style={[styles.mode]} accessibilityLabel="Sonde : bientôt" aria-disabled>
              <Lock size={16} color={colors.onForestMuted} strokeWidth={2.2} />
              <T style={{ color: colors.onForestMuted, fontSize: 14, fontWeight: "700" }}>Sonde : bientôt</T>
            </View>
            <View style={[styles.mode, { backgroundColor: "#fff" }]} accessibilityRole="radio" accessibilityState={{ selected: true }}>
              <PencilLine size={18} color={colors.forest} strokeWidth={2} />
              <T style={{ color: colors.forest, fontSize: 14, fontWeight: "700" }}>À la main</T>
            </View>
          </View>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[formColumn, { padding: 18, gap: 10, paddingBottom: 28 }]}>
        {error ? <Alert>{error}</Alert> : null}
        <View style={styles.dateCard}>
          <View style={styles.dateHead}>
            <View style={styles.dateIcon}>
              <CalendarDays size={22} color={colors.forest} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontSize: 16, fontWeight: "600" }}>Date du relevé</T>
              <T style={{ color: colors.muted, fontSize: 13 }}>Aujourd&apos;hui, ou le jour où le kit a été lu.</T>
            </View>
          </View>
          <DateField label="Date du relevé" value={day} onChange={(v) => setDay(v && v <= todayIso() ? v : todayIso())} max={todayIso()} />
          {previous ? (
            <View style={styles.prevRow}>
              <History size={16} color={colors.forest} strokeWidth={2.2} />
              <T style={{ flex: 1, color: colors.forest, fontSize: 13, fontWeight: "500" }}>
                {`Relevé précédent : ${shortDate(previous.measured_at.slice(0, 10))} · ${Math.max(daysBetween(previous.measured_at, measuredAt(day)), 0)} j avant. Ses valeurs sont sous chaque case.`}
              </T>
            </View>
          ) : null}
        </View>
        <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }}>
          Sonde plantée en sol humide, loin des bords. Laissez vide ce que le kit ne mesure pas.
        </T>
        {!params ? (
          <ActivityIndicator color={colors.forest} />
        ) : (
          <View style={styles.grid}>
            {kit.map((p) => {
              const bad = check?.errors[p.code];
              const odd = check?.unusual[p.code];
              const tint = bad ? colors.danger : odd ? colors.warning : colors.ink;
              return (
                <View key={p.code} style={[styles.cell, bad ? styles.cellBad : odd ? styles.cellOdd : null]}>
                  <T style={styles.cellLabel} numberOfLines={1}>
                    {p.label}
                  </T>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                    <TextInput
                      accessibilityLabel={`${p.label}${p.unit ? ` en ${p.unit}` : ""}`}
                      keyboardType="decimal-pad"
                      value={draft.values[p.code] ?? ""}
                      onChangeText={(t) => setDraft({ ...draft, values: { ...draft.values, [p.code]: t } })}
                      placeholder="—"
                      placeholderTextColor="#8A9AA6"
                      maxLength={8}
                      style={[styles.cellInput, { color: tint }]}
                    />
                    {p.unit ? <T style={styles.unit}>{p.unit}</T> : null}
                  </View>
                  {prevOf(p.code) ? <T style={styles.prevValue}>{`avant : ${prevOf(p.code)}`}</T> : null}
                  {bad || odd ? (
                    <View style={{ flexDirection: "row", gap: 4, alignItems: "flex-start" }}>
                      <AlertTriangle size={12} color={tint} style={{ marginTop: 2 }} />
                      <T style={{ flex: 1, color: tint, fontSize: 11, fontWeight: "700" }}>{bad ?? odd}</T>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
        <Label>Profondeur</Label>
        <ChipPick label="Profondeur de la sonde" options={DEPTHS} value={draft.depth} onChange={(depth) => setDraft({ ...draft, depth })} height={40} />
        <IconField Icon={Gauge} label="Modèle du kit (facultatif)" value={draft.device} onChangeText={(device) => setDraft({ ...draft, device })} placeholder="Testeur 7 en 1" />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={formColumn}>
          {blocked && check?.filled ? <T style={styles.reason}>Corrigez les valeurs impossibles (en rouge).</T> : null}
          <Pressable
            onPress={() => void save()}
            disabled={blocked || busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: blocked || busy, busy }}
            style={({ pressed }) => [styles.cta, (pressed || blocked) && { opacity: blocked ? 0.45 : 0.85 }]}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Sprout size={24} color="#fff" strokeWidth={2} />}
            <T style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>Voir les recommandations</T>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingHorizontal: 20, paddingBottom: 18 },
  title: { color: "#fff", fontSize: 22, fontWeight: "700" },
  sub: { color: colors.onForestMuted, fontSize: 13, fontWeight: "700", marginTop: 2 },
  modes: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)" },
  mode: { flex: 1, height: 42, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cell: { width: "48.5%", minHeight: 68, borderRadius: 18, backgroundColor: colors.canvas, paddingVertical: 9, paddingHorizontal: 12, gap: 2, ...shadow.card },
  cellBad: { backgroundColor: colors.dangerBg },
  cellOdd: { backgroundColor: colors.warningBg },
  cellLabel: { fontSize: 12, fontWeight: "700", color: colors.muted },
  cellInput: { flex: 1, minWidth: 0, fontSize: 20, fontFamily: fonts.bold, paddingVertical: 0, outlineStyle: "none" } as object,
  unit: { fontSize: 12, fontWeight: "700", color: colors.muted },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  reason: { color: colors.muted, fontSize: 13, fontWeight: "700", textAlign: "center", marginBottom: 8 },
  cta: { height: 64, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  dateCard: { borderRadius: 22, backgroundColor: colors.canvas, padding: 14, gap: 12, ...shadow.card },
  dateHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  dateIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  prevRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 10, borderRadius: 14, backgroundColor: colors.brand50 },
  prevValue: { fontSize: 11, color: colors.muted },
  badge: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
