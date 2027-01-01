import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Bird,
  Bug,
  CalendarDays,
  Check,
  CircleSlash,
  Droplets,
  Frown,
  KeyRound,
  Leaf,
  Lock,
  Meh,
  NotebookPen,
  Package,
  PartyPopper,
  Pencil,
  Smile,
  Sprout,
  Sun,
  Undo2,
  Wheat,
  X,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Pill } from "@/components/agent-ui";
import { ModalFrame } from "@/components/app-frame";
import { DateField } from "@/components/date-field";
import { IconField, TilePick, type TileOption } from "@/components/enrolment/kit";
import { CropArt, type CropArtKind } from "@/components/home-art";
import { CardHead, SheetButton, SheetCard } from "@/components/sheet-ui";
import { Alert, T } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import {
  closeProblem,
  CONDITIONS,
  conditionLabel,
  currentStep,
  type CycleView,
  cycleView,
  harvestLine,
  type LocalCheck,
  type Result,
  shortDate,
  signLabel,
  STEP_SIGNS,
  stateLabel,
  type StepView,
  todayIso,
  undoable,
} from "@/lib/itinerary";
import { loadPack, localChecks } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { submit as submitOp } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

type Icon = TileOption<string>[2];
const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);
const CONDITION_ICONS: Record<string, Icon> = { good: Smile, average: Meh, poor: Frown };
const SIGN_ICONS: Record<string, Icon> = { pests: Bug, disease: Leaf, weeds: Sprout, dry: Sun, flood: Droplets, birds: Bird };
const RESULTS = [
  ["done", "Fait", Check],
  ["different", "Fait autrement", Pencil],
  ["skipped", "Pas fait", X],
] as const;
const CONDITION_OPTIONS = CONDITIONS.map(([k, l]) => [k, l, CONDITION_ICONS[k] ?? Smile] as const);
const SIGN_OPTIONS = STEP_SIGNS.map(([k, l]) => [k, l, SIGN_ICONS[k] ?? Bug] as const);
const CONDITION_TONE: Record<string, "success" | "warning" | "danger"> = { good: "success", average: "warning", poor: "danger" };

/**
 * Itinéraire d'un cycle, étape par étape (2027) : l'étape en cours est mise en avant ; l'agent
 * note ce qu'il a fait et ce qu'il a vu (état de la culture, signes, note) pour la fermer, puis
 * l'étape suivante s'ouvre. Avec ou sans réseau (file d'envoi `itinerary_check`).
 */
export default function CycleItineraryScreen() {
  const { cycle } = useLocalSearchParams<{ cycle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>(null);
  const [view, setView] = useState<CycleView | null>(null);
  const [local, setLocal] = useState<LocalCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [result, setResult] = useState<Result>("done");
  const [day, setDay] = useState<0 | 1 | 2>(0);
  const [date, setDate] = useState(todayIso());
  const [condition, setCondition] = useState("");
  const [signs, setSigns] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closedMsg, setClosedMsg] = useState<string | null>(null);
  const [detail, setDetail] = useState<StepView | null>(null);

  const load = useCallback(
    async (network = true) => {
      if (!workspace || !cycle) return;
      try {
        const r = await loadPack(workspace, network);
        const mine = await localChecks(workspace, r.pack);
        const v = r.pack ? cycleView(r.pack, cycle, mine, todayIso()) : null;
        setView(v);
        setLocal(mine);
        setMissing(!v);
      } catch (e) {
        if (e instanceof SessionExpiredError) expire();
      } finally {
        setLoading(false);
      }
    },
    [workspace, cycle, expire],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  function reset() {
    setResult("done");
    setDay(0);
    setDate(todayIso());
    setCondition("");
    setSigns([]);
    setNote("");
    setError(null);
  }

  function pickDay(d: 0 | 1 | 2) {
    setDay(d);
    if (d === 0) setDate(todayIso());
    if (d === 1) setDate(todayIso(new Date(Date.now() - 86_400_000)));
  }

  async function record(step: StepView, choice: "done" | "skipped" | "undone") {
    if (!workspace || !cycle || !view) return;
    if (choice !== "undone") {
      const problem = closeProblem(result, condition, note);
      if (problem) return setError(problem);
    }
    setBusy(choice);
    setError(null);
    try {
      const text = result === "different" && choice === "done" ? `Fait autrement : ${note.trim()}` : note.trim();
      const sent = await submitOp(api, {
        workspace,
        entity_type: "itinerary_check",
        params: { cycle },
        payload: {
          step: step.id,
          status: choice,
          done_on: choice === "done" ? date : null,
          note: choice === "undone" ? "" : text.slice(0, 500),
          condition: choice === "undone" ? "" : condition,
          signs: choice === "undone" ? [] : signs,
          client_created_at: new Date().toISOString(),
        },
        label: `${choice === "done" ? "Fait" : choice === "skipped" ? "Pas fait" : "Rouverte"} : ${step.title} · ${view.cycle.parcel.agroid}`,
      });
      setClosedMsg(
        choice === "undone"
          ? `« ${step.title} » est rouverte.`
          : `« ${step.title} » est fermée${sent.kind === "queued" ? " (envoi au retour du réseau)" : ""}.`,
      );
      setDetail(null);
      reset();
      await load(sent.kind === "applied");
      scroll.current?.scrollTo({ y: 0, animated: true });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  const pending = local.filter((l) => l.cycle === cycle).length;
  const total = view?.counts.total ?? 0;
  const closedCount = (view?.counts.done ?? 0) + (view?.counts.skipped ?? 0);
  const pct = total ? Math.round((closedCount / total) * 100) : 0;
  const harvest = harvestLine(view?.cycle.harvest);
  const cur = view && view.name ? currentStep(view) : null;
  const reopen = view ? undoable(view) : null;
  const problem = closeProblem(result, condition, note);
  const code = view?.cycle.crop_code ?? "";
  const dateOk = result === "skipped" || (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayIso());

  return (
    <>
      <ScrollView ref={scroll as never} style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <GreenBand bottom={26}>
          <View style={[formColumn, { width: "100%" }]}>
            <BandTitle
              title={view ? view.cycle.crop : "Itinéraire"}
              subtitle={view ? [view.cycle.parcel.local_name || view.cycle.parcel.agroid, view.cycle.operator].filter(Boolean).join(" · ") : undefined}
              onBack={() => (router.canGoBack() ? router.back() : router.replace("/itineraire"))}
            />
            {view && view.name ? (
              <View style={styles.bandRow}>
                <View style={styles.bandArt}>{CROP_ART.has(code) ? <CropArt kind={code as CropArtKind} size={40} /> : <Sprout size={30} color={colors.forest} />}</View>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <T style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>
                      {closedCount} / {total} étapes
                    </T>
                    <T style={{ color: colors.onForestMuted, fontSize: 13 }} numberOfLines={1}>
                      {view.cycle.campaign || view.name}
                    </T>
                  </View>
                  <View style={styles.bandTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
                    <View style={[styles.bandFill, { width: `${pct}%` }]} />
                  </View>
                  {view.stage ? <T style={{ color: colors.onForestMuted, fontSize: 13 }}>Stade attendu : {view.stage}</T> : null}
                </View>
              </View>
            ) : null}
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 14 }]}>
          {loading ? <ActivityIndicator color={colors.forest} /> : null}
          {!loading && missing ? <Alert tone="warning">Ce cycle n&apos;est pas dans la copie du téléphone. Ouvrez les itinéraires avec du réseau pour la mettre à jour.</Alert> : null}
          {closedMsg ? <Alert tone="info">{closedMsg}</Alert> : null}
          {pending && !closedMsg ? <Alert tone="info">{pending > 1 ? `${pending} saisies gardées` : "Saisie gardée"} sur le téléphone : envoi automatique au retour du réseau.</Alert> : null}
          {view?.delays.map((d) => (
            <Alert key={d} tone="danger">
              {d}
            </Alert>
          ))}
          {view && !view.name ? (
            <SheetCard>
              <CardHead art="route" title="Pas encore d'itinéraire" hint="L'équipe agronomique PEST AI prépare l'itinéraire validé de cette culture pour votre zone." />
            </SheetCard>
          ) : null}
          {view?.name && view.steps.every((x) => x.state === "undated") ? <Alert tone="warning">Indiquez la date de semis du cycle pour dater les étapes.</Alert> : null}

          {cur ? (
            <SheetCard>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                <View style={[styles.bigNum, cur.step.state === "late" && { backgroundColor: colors.danger }]}>
                  <T style={{ color: cur.step.state === "late" ? "#fff" : colors.night, fontSize: 20, fontWeight: "600" }}>{cur.index + 1}</T>
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <T style={{ color: colors.muted, fontSize: 13 }}>
                    Étape {cur.index + 1} sur {total} · en cours
                  </T>
                  <T style={{ fontSize: 21, fontWeight: "600", lineHeight: 26 }} accessibilityRole="header">
                    {cur.step.title}
                  </T>
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Pill
                      label={`${stateLabel(cur.step)}${cur.step.due ? ` · ${cur.step.estimated ? "vers le " : ""}${shortDate(cur.step.due)}` : ""}`}
                      tone={cur.step.state === "late" ? "danger" : cur.step.state === "now" ? "warning" : "neutral"}
                      Icon={CalendarDays}
                    />
                    {cur.step.is_key ? <Pill label="Étape clé" tone="orange" Icon={KeyRound} /> : null}
                  </View>
                </View>
              </View>
              {cur.step.instructions ? <T style={{ lineHeight: 22 }}>{cur.step.instructions}</T> : null}
              {cur.step.inputs ? (
                <View style={styles.inputs}>
                  <Package size={18} color={colors.forest} />
                  <T style={{ flex: 1, fontWeight: "600" }}>{cur.step.inputs}</T>
                </View>
              ) : null}

              <View style={styles.sep} />
              <T style={styles.q}>Qu&apos;avez-vous fait ?</T>
              <TilePick label="Ce qui a été fait" options={RESULTS} value={result} onChange={(v) => { setResult(v); setError(null); }} columns={3} height={74} />
              {result !== "skipped" ? (
                <>
                  <T style={styles.q}>Quand ?</T>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {(["Aujourd'hui", "Hier", "Autre jour"] as const).map((label, d) => (
                      <Pressable key={label} onPress={() => pickDay(d as 0 | 1 | 2)} accessibilityRole="radio" accessibilityState={{ selected: day === d }} style={[styles.day, day === d && styles.dayOn]}>
                        <T style={[styles.dayText, day === d && { color: colors.forest }]}>{label}</T>
                      </Pressable>
                    ))}
                  </View>
                  {day === 2 ? <DateField label="Fait le" value={date} max={todayIso()} onChange={setDate} /> : null}
                </>
              ) : null}

              <T style={styles.q}>
                État de la culture <T style={{ color: colors.danger }}>*</T>
              </T>
              <TilePick label="État de la culture" options={CONDITION_OPTIONS} value={condition} onChange={(v) => { setCondition(v); setError(null); }} columns={3} height={74} />
              <T style={styles.q}>Ce que vous avez vu</T>
              <TilePick
                label="Signes vus dans le champ"
                options={SIGN_OPTIONS}
                value={signs}
                onChange={(v) => setSigns((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))}
                columns={3}
                height={74}
                check
              />
              <IconField
                Icon={NotebookPen}
                label={result === "done" ? "Observation (facultatif)" : result === "different" ? "Ce qui a changé *" : "Pourquoi ? *"}
                placeholder={result === "different" ? "Ex. : 2 sacs au lieu de 3, sol humide" : result === "skipped" ? "Ex. : pas d'engrais disponible" : "Ex. : levée régulière"}
                value={note}
                onChangeText={(v) => {
                  setNote(v);
                  setError(null);
                }}
                multiline
                maxLength={460}
              />
              {error ? <Alert>{error}</Alert> : null}
              <SheetButton
                label="Fermer l'étape"
                tone="primary"
                icon={<Check size={20} color="#fff" />}
                busy={busy === "done" || busy === "skipped"}
                disabled={Boolean(busy) || !dateOk}
                onPress={() => void record(cur.step, result === "skipped" ? "skipped" : "done")}
              />
              <T style={styles.hint}>{problem ? `Pour fermer : ${problem.charAt(0).toLowerCase()}${problem.slice(1)}` : "L'étape suivante s'ouvrira ensuite."}</T>
            </SheetCard>
          ) : view && view.name && total ? (
            <SheetCard>
              <View style={{ alignItems: "center", gap: 8, paddingVertical: 6 }}>
                <PartyPopper size={36} color={colors.forest} />
                <T style={{ fontSize: 19, fontWeight: "600" }}>Itinéraire terminé</T>
                <T style={{ color: colors.muted, textAlign: "center" }}>Toutes les étapes sont fermées pour ce cycle.</T>
              </View>
            </SheetCard>
          ) : null}

          {harvest ? (
            <View style={styles.harvest}>
              <Wheat size={20} color={colors.forest} />
              <T style={{ flex: 1, fontWeight: "600" }}>{harvest}</T>
            </View>
          ) : null}

          {view && view.name ? (
            <SheetCard>
              <CardHead art="route" title="Toutes les étapes" hint={`${view.name} · v${view.version}`} />
              {view.steps.map((st, i) => {
                const closed = st.state === "done" || st.state === "skipped";
                const isCur = cur?.index === i;
                const locked = !closed && !isCur;
                return (
                  <Pressable
                    key={st.id}
                    disabled={!closed}
                    onPress={() => setDetail(st)}
                    accessibilityRole={closed ? "button" : "text"}
                    accessibilityLabel={`Étape ${i + 1}, ${st.title}, ${locked ? "verrouillée" : stateLabel(st)}`}
                    style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.8 }]}
                  >
                    <View
                      style={[
                        styles.node,
                        st.state === "done" && { backgroundColor: colors.leaf },
                        st.state === "skipped" && { backgroundColor: colors.lineStrong },
                        isCur && { backgroundColor: st.state === "late" ? colors.danger : colors.gold },
                      ]}
                    >
                      {st.state === "done" ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
                      {st.state === "skipped" ? <CircleSlash size={14} color="#fff" /> : null}
                      {isCur ? <T style={{ fontSize: 13, fontWeight: "600", color: st.state === "late" ? "#fff" : colors.night }}>{i + 1}</T> : null}
                      {locked ? <Lock size={13} color={colors.muted} /> : null}
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <T style={{ fontWeight: "600", fontSize: 15, color: locked ? colors.muted : colors.ink }} numberOfLines={2}>
                        {st.title}
                      </T>
                      <T style={{ fontSize: 13, color: isCur && st.state === "late" ? colors.danger : colors.muted }}>
                        {closed
                          ? `${closedLine(st)}${st.local ? " · pas encore envoyé" : ""}`
                          : isCur
                            ? `En cours · ${stateLabel(st)}`
                            : `Après l'étape ${cur ? cur.index + 1 : i}${st.due ? ` · prévue le ${shortDate(st.due)}` : ""}`}
                      </T>
                      {closed && (st.condition || st.signs.length) ? (
                        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                          {st.condition ? <Pill label={`Culture : ${conditionLabel(st.condition).toLowerCase()}`} tone={CONDITION_TONE[st.condition] ?? "neutral"} /> : null}
                          {st.signs.slice(0, 2).map((s) => (
                            <Pill key={s} label={signLabel(s)} tone="neutral" />
                          ))}
                          {st.signs.length > 2 ? <Pill label={`+${st.signs.length - 2}`} tone="neutral" /> : null}
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </SheetCard>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={Boolean(detail)} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <ModalFrame>
          <Pressable style={styles.scrim} onPress={() => setDetail(null)} accessibilityLabel="Fermer" />
          {detail ? (
            <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
              <View style={styles.grip} />
              <ScrollView contentContainerStyle={{ gap: 12 }}>
                <T style={{ fontSize: 20, fontWeight: "600" }}>{detail.title}</T>
                <T style={{ color: colors.muted }}>
                  {closedLine(detail)}
                  {detail.fromCycle ? " · date enregistrée sur le cycle" : ""}
                </T>
                {detail.condition ? (
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Pill label={`Culture : ${conditionLabel(detail.condition).toLowerCase()}`} tone={CONDITION_TONE[detail.condition] ?? "neutral"} />
                    {detail.signs.map((s) => (
                      <Pill key={s} label={signLabel(s)} tone="neutral" />
                    ))}
                  </View>
                ) : null}
                <SheetCard>
                  <T style={{ lineHeight: 22 }}>{detail.note ? `« ${detail.note} »` : "Sans observation écrite"}</T>
                </SheetCard>
                {reopen?.id === detail.id ? (
                  <SheetButton label="Rouvrir cette étape" icon={<Undo2 size={18} color={colors.forest} />} busy={busy === "undone"} onPress={() => void record(detail, "undone")} />
                ) : !detail.fromCycle ? (
                  <T style={styles.hint}>Seule la dernière étape fermée peut être rouverte.</T>
                ) : null}
              </ScrollView>
            </View>
          ) : null}
        </ModalFrame>
      </Modal>
    </>
  );
}

/** « Fait le 01/01/27 · 6 j de retard », « Pas fait ». */
function closedLine(st: StepView): string {
  if (st.state !== "done") return stateLabel(st);
  const when = st.doneOn ? `Fait le ${shortDate(st.doneOn)}` : "Fait";
  if (!st.gap) return when;
  return `${when} · ${Math.abs(st.gap)} j ${st.gap > 0 ? "de retard" : "d'avance"}`;
}

const styles = StyleSheet.create({
  bandRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 18 },
  bandArt: { width: 58, height: 58, borderRadius: 18, backgroundColor: "#F3F7F4", alignItems: "center", justifyContent: "center" },
  bandTrack: { height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  bandFill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
  bigNum: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  inputs: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.brand50, borderRadius: radius.lg, padding: 12 },
  sep: { height: 1, backgroundColor: colors.line },
  q: { fontSize: 15, fontWeight: "600", marginBottom: -6 },
  day: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  dayOn: { borderColor: colors.forest, backgroundColor: colors.brand50 },
  dayText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  hint: { fontSize: 13, color: colors.muted, textAlign: "center" },
  harvest: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.brand50, borderRadius: radius.lg, padding: 14 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, alignItems: "flex-start" },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  node: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.subtle, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, backgroundColor: "rgba(11,25,41,0.45)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "80%", backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 12 },
  grip: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginBottom: 14 },
});
