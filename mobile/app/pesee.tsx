import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Camera, Check, CloudOff, Info, Minus, Plus, Scale, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, T, fontFor } from "@/components/ui";
import { todayIso } from "@/lib/agriculture";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import { loadSnapshot } from "@/lib/parcel-cache";
import { type LocalFile, attachmentBody, takePhoto } from "@/lib/photos";
import { DAY_CHOICES, dayIso } from "@/lib/producer-harvest";
import { VISIT_START_ROUTE } from "@/lib/routes";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { canWeigh, frNumber, gapPct, gapVerdict, harvestPayload, parseKg, perBag } from "@/lib/weighing";
import { colors } from "@/theme";

type CycleRow = components["schemas"]["CropCycle"];
type CycleYield = components["schemas"]["CycleYield"];
type Paginated<T> = { results: T[] };

/**
 * Pesée de récolte (app agent V2, lot 4) : le poids en très grand, les sacs avec + et −, le poids
 * lu sur la balance, la photo du ticket, et la comparaison avec la récolte prévue. « Valider »
 * enregistre une récolte « pesée » du cycle ; sans réseau, elle part au retour du réseau.
 */
export default function WeighingScreen() {
  const { parcelle, cycle: cycleParam } = useLocalSearchParams<{ parcelle?: string; cycle?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cycles, setCycles] = useState<CycleRow[] | null>(null);
  const [cycleId, setCycleId] = useState<string | null>(cycleParam ?? null);
  const [who, setWho] = useState<{ producer: string; parcel: string }>({ producer: "", parcel: "" });
  const [expected, setExpected] = useState<number | null>(null);
  const [bags, setBags] = useState(0);
  const [weight, setWeight] = useState("");
  const [day, setDay] = useState(0);
  const [ticket, setTicket] = useState<LocalFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ pending: boolean; kg: number; warning: string | null } | null>(null);

  useEffect(() => {
    if (!workspace || !parcelle) return;
    let alive = true;
    void (async () => {
      const [snap, list] = await Promise.all([
        loadSnapshot(workspace).catch(() => null),
        cachedGet<Paginated<CycleRow>>(api, "/api/v1/crop-cycles/", { workspace, query: { parcel: parcelle } })
          .then((r) => r.data.results)
          .catch((e) => {
            if (e instanceof SessionExpiredError) expire();
            return [] as CycleRow[];
          }),
      ]);
      if (!alive) return;
      const p = snap?.parcels.find((x) => x.id === parcelle);
      setWho({ producer: p?.operator_name ?? "", parcel: p?.local_name || p?.agroid || "Parcelle" });
      const open = list.filter((c) => canWeigh(c.status) && !c.is_archived);
      setCycles(open);
      setCycleId((cur) => (cur && open.some((c) => c.id === cur) ? cur : (open[0]?.id ?? null)));
    })();
    return () => {
      alive = false;
    };
  }, [workspace, parcelle, expire]);

  // Récolte prévue du cycle (référence de rendement × surface), pour repérer une pesée anormale.
  useEffect(() => {
    if (!workspace || !cycleId) return;
    setExpected(null);
    void cachedGet<CycleYield>(api, `/api/v1/crop-cycles/${cycleId}/yield/`, { workspace })
      .then((r) => setExpected(r.data.estimate_kg ?? r.data.expected_kg ?? null))
      .catch(() => setExpected(null));
  }, [workspace, cycleId]);

  const totalKg = useMemo(() => {
    const n = parseKg(weight);
    return Number.isFinite(n) ? n : 0;
  }, [weight]);
  const avg = perBag(totalKg, bags);
  const gap = gapPct(totalKg, expected);
  const verdict = gapVerdict(gap);
  const cycle = cycles?.find((c) => c.id === cycleId) ?? null;

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/accueil"));
  const subtitle = [who.producer, who.parcel, cycle?.crop.name_fr].filter(Boolean).join(" · ");

  async function snap() {
    setError(null);
    try {
      const f = await takePhoto();
      if (f) setTicket(f);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo impossible.");
    }
  }

  async function validate() {
    if (!workspace || !cycle || !parcelle) return;
    if (!(totalKg > 0)) return setError("Tapez le poids lu sur la balance.");
    setBusy(true);
    setError(null);
    const date = dayIso(todayIso(), day);
    const label = `${frNumber(totalKg)} kg pesés · ${who.producer || who.parcel} · ${cycle.crop.name_fr}`;
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "harvest",
        params: { cycle: cycle.id },
        payload: harvestPayload({ totalKg, bags, date, ticket: !!ticket }),
        label,
      });
      let pending = sent.kind !== "applied";
      let warning: string | null = null;
      if (ticket) {
        try {
          const r = await submitOp(api, {
            workspace,
            entity_type: "attachment",
            params: {},
            payload: {
              ...attachmentBody(ticket, "photo_harvest", { parcel: parcelle }, { caption: `Ticket de pesée · ${date}` }),
              _after: `@op:${sent.op.id}`,
            },
            label: `Ticket de pesée · ${who.parcel}`,
          });
          if (r.kind !== "applied") pending = true;
        } catch (e) {
          if (e instanceof SessionExpiredError) throw e;
          warning = "La pesée est enregistrée, mais la photo du ticket a été refusée (format ou taille).";
        }
      }
      setDone({ pending, kg: totalKg, warning });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof NetworkError) setError("Pas de réseau : la pesée reste à l'écran. Réessayez.");
      else if (e instanceof ApiError && e.status === 403) setError("Votre rôle ne permet pas d'enregistrer une récolte.");
      else setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Retour" style={styles.back}>
        <ArrowLeft size={22} color={colors.ink} />
      </Pressable>
      <View style={{ flex: 1, alignItems: "center", paddingRight: 48, minWidth: 0 }}>
        <T style={{ fontSize: 18, fontWeight: "600" }} accessibilityRole="header">
          Pesée de récolte
        </T>
        {subtitle ? (
          <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
    </View>
  );

  if (!parcelle)
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        {header}
        <View style={[formColumn, { padding: 20, gap: 14 }]}>
          <Alert tone="info">Ouvrez la fiche de la parcelle récoltée, puis touchez « Pesée ».</Alert>
          <Pressable onPress={() => router.replace(VISIT_START_ROUTE)} accessibilityRole="button" style={styles.primary}>
            <T style={styles.primaryText}>Choisir une parcelle</T>
          </Pressable>
        </View>
      </View>
    );

  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, justifyContent: "center", padding: 24 }}>
        <View style={[formColumn, { alignItems: "center", gap: 14 }]}>
          <View style={[styles.doneIcon, done.pending && { backgroundColor: colors.goldSoft }]}>
            {done.pending ? <CloudOff size={40} color={colors.warning} /> : <Check size={44} color="#fff" strokeWidth={2.6} />}
          </View>
          <T style={{ fontSize: 24, fontWeight: "600", textAlign: "center" }}>{done.pending ? "Pesée gardée sur le téléphone" : "Pesée enregistrée"}</T>
          <T style={{ fontSize: 40, fontWeight: "600", color: colors.forest }}>{frNumber(done.kg)} kg</T>
          <T style={{ color: colors.muted, textAlign: "center" }}>
            {done.pending ? "Elle partira toute seule au retour du réseau." : "Le producteur la verra dans ses récoltes."}
          </T>
          {done.warning ? <Alert>{done.warning}</Alert> : null}
          <Pressable onPress={() => router.replace("/accueil")} accessibilityRole="button" style={[styles.primary, { alignSelf: "stretch" }]}>
            <T style={styles.primaryText}>Retour à ma tournée</T>
          </Pressable>
          <Pressable onPress={() => router.replace({ pathname: "/parcelles/[id]", params: { id: parcelle } })} accessibilityRole="button" style={styles.secondary}>
            <T style={{ fontSize: 16, fontWeight: "600", color: colors.forest }}>Voir la parcelle</T>
          </Pressable>
        </View>
      </View>
    );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      {cycles === null ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />
      ) : !cycles.length ? (
        <View style={[formColumn, { padding: 20 }]}>
          <Alert tone="info">Aucune culture en cours sur cette parcelle : démarrez d&apos;abord son cycle (fiche de la parcelle, « Itinéraire »).</Alert>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[formColumn, { paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 120, gap: 14 }]} keyboardShouldPersistTaps="handled">
          {cycles.length > 1 ? (
            <View style={styles.row}>
              {cycles.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setCycleId(c.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: c.id === cycleId }}
                  style={[styles.chip, c.id === cycleId && styles.chipOn]}
                >
                  <T style={{ fontWeight: "600", color: c.id === cycleId ? "#fff" : colors.ink }}>{c.crop.name_fr}</T>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={styles.hero} accessible accessibilityLabel={`Poids total pesé : ${frNumber(totalKg)} kilos`}>
            <T style={{ color: colors.lime, fontSize: 15, fontWeight: "500" }}>Poids total pesé</T>
            <T style={{ color: "#fff", fontSize: 52, fontWeight: "600", lineHeight: 62 }} numberOfLines={1} adjustsFontSizeToFit>
              {frNumber(totalKg)} kg
            </T>
            <T style={{ color: colors.onForestMuted, fontSize: 15 }}>
              {bags ? `${bags} sac${bags > 1 ? "s" : ""}` : "Sacs non comptés"}
              {avg ? ` · ${frNumber(avg)} kg par sac en moyenne` : ""}
            </T>
          </View>

          <T style={styles.label}>Nombre de sacs</T>
          <View style={styles.stepper}>
            <Pressable onPress={() => setBags((b) => Math.max(0, b - 1))} accessibilityRole="button" accessibilityLabel="Un sac de moins" style={[styles.step, { backgroundColor: colors.brand50 }]}>
              <Minus size={26} color={colors.forest} />
            </Pressable>
            <TextInput
              value={String(bags)}
              onChangeText={(t) => setBags(Math.min(9999, Number(t.replace(/\D/g, "")) || 0))}
              keyboardType="number-pad"
              accessibilityLabel="Nombre de sacs"
              style={[styles.stepValue, fontFor("600")]}
            />
            <Pressable onPress={() => setBags((b) => b + 1)} accessibilityRole="button" accessibilityLabel="Un sac de plus" style={[styles.step, { backgroundColor: colors.forest }]}>
              <Plus size={26} color="#fff" />
            </Pressable>
          </View>

          <T style={styles.label}>Poids lu sur la balance</T>
          <View style={[styles.weight, weight ? { borderColor: colors.forest } : null]}>
            <Scale size={22} color={colors.forest} />
            <TextInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.lineStrong}
              accessibilityLabel="Poids total en kilos"
              style={[styles.weightInput, fontFor("600")]}
            />
            <T style={{ fontSize: 18, color: colors.muted }}>kg</T>
          </View>

          <Pressable onPress={() => void snap()} accessibilityRole="button" style={styles.ticket}>
            <View style={styles.ticketIcon}>
              <Camera size={24} color={colors.forest} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontSize: 16, fontWeight: "600" }}>Photo du ticket de pesée</T>
              <T style={{ fontSize: 14, color: colors.muted }}>
                {ticket ? `Prise à ${new Date(ticket.capturedAt ?? Date.now()).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "Facultatif, conseillé"}
              </T>
            </View>
            {ticket ? (
              <Pressable onPress={() => setTicket(null)} accessibilityRole="button" accessibilityLabel="Retirer la photo" hitSlop={8} style={styles.ticketOk}>
                <Check size={18} color="#fff" strokeWidth={3} />
              </Pressable>
            ) : null}
          </Pressable>

          <T style={styles.label}>Jour de la pesée</T>
          <View style={styles.row}>
            {DAY_CHOICES.map((d) => (
              <Pressable key={d.code} onPress={() => setDay(d.code)} accessibilityRole="button" accessibilityState={{ selected: day === d.code }} style={[styles.chip, day === d.code && styles.chipOn]}>
                <T style={{ fontWeight: "600", color: day === d.code ? "#fff" : colors.ink }}>{d.label}</T>
              </Pressable>
            ))}
          </View>

          {verdict && expected ? (
            <View style={[styles.note, verdict === "check" && { backgroundColor: colors.dangerBg }]}>
              {verdict === "check" ? <X size={18} color={colors.danger} /> : <Info size={18} color={colors.warning} />}
              <T style={{ flex: 1, color: verdict === "check" ? colors.danger : colors.warning, fontSize: 15 }}>
                Prévu : {frNumber(expected, 0)} kg. Écart de {gap! > 0 ? "+" : ""}
                {gap} %{verdict === "check" ? ", à vérifier (balance, sacs oubliés, bonne parcelle)." : ", normal."}
              </T>
            </View>
          ) : null}

          {error ? <Alert>{error}</Alert> : null}
        </ScrollView>
      )}

      {cycle ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <Pressable
            onPress={() => void validate()}
            disabled={busy || !(totalKg > 0)}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy || !(totalKg > 0) }}
            style={[formColumn, styles.primary, (busy || !(totalKg > 0)) && { opacity: 0.5 }]}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Check size={20} color="#fff" strokeWidth={2.6} />}
            <T style={styles.primaryText}>Valider la pesée</T>
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: colors.forest, borderRadius: 24, paddingVertical: 22, paddingHorizontal: 18, alignItems: "center", gap: 2 },
  label: { fontSize: 16, fontWeight: "600", marginTop: 4 },
  stepper: { flexDirection: "row", alignItems: "center", backgroundColor: colors.canvas, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 8 },
  step: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  stepValue: { flex: 1, minWidth: 0, width: 0, textAlign: "center", fontSize: 28, color: colors.ink, padding: 0, outlineStyle: "none" } as object,
  weight: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: 20, borderWidth: 2, borderColor: colors.line, paddingHorizontal: 18, height: 64 },
  weightInput: { flex: 1, minWidth: 0, width: 0, fontSize: 26, color: colors.ink, padding: 0, outlineStyle: "none" } as object,
  ticket: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 12 },
  ticketIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  ticketOk: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.goldSoft, borderRadius: 16, padding: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 16, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas, justifyContent: "center" },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, paddingHorizontal: 20 },
  primary: { height: 56, borderRadius: 18, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, alignSelf: "stretch" },
  primaryText: { color: "#fff", fontSize: 17, fontWeight: "600" },
  secondary: { height: 52, alignItems: "center", justifyContent: "center" },
  doneIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
});
