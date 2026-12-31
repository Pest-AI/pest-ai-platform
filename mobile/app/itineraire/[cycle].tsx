import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { Check, ChevronRight, CircleSlash, Clock, KeyRound, Pencil, Undo2, Wheat, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/date-field";
import { BandTitle, GreenBand, Panel, Pill } from "@/components/agent-ui";
import { Alert, Button, Input, T } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import {
  type CycleView,
  type LocalCheck,
  type StepView,
  cycleView,
  harvestLine,
  shortDate,
  stateLabel,
  todayIso,
} from "@/lib/itinerary";
import { loadPack, localChecks } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { submit as submitOp } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { colors, radius, shadow } from "@/theme";
import { ModalFrame } from "@/components/app-frame";

const STATE_COLOR: Record<StepView["state"], string> = {
  done: colors.success,
  skipped: colors.muted,
  late: colors.danger,
  now: colors.warning,
  upcoming: colors.muted,
  undated: colors.muted,
};

/** Fiche itinéraire d'un cycle : l'agent coche chaque étape (fait, pas fait), avec ou sans réseau. */
export default function CycleItineraryScreen() {
  const { cycle } = useLocalSearchParams<{ cycle: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<CycleView | null>(null);
  const [local, setLocal] = useState<LocalCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [otherDay, setOtherDay] = useState(false);
  /** Choix de la feuille de validation (lot 19C) : fait, fait autrement, pas fait. */
  const [result, setResult] = useState<"done" | "different" | "skipped">("done");
  const [day, setDay] = useState<0 | 1 | 2>(0);
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);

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

  function toggle(id: string) {
    setOpen((cur) => (cur === id ? null : id));
    setOtherDay(false);
    setDate(todayIso());
    setNote("");
    setResult("done");
    setDay(0);
    setError(null);
  }

  /** Jour choisi : aujourd'hui, hier, ou une autre date. */
  function pickDay(d: 0 | 1 | 2) {
    setDay(d);
    setOtherDay(d === 2);
    if (d === 0) setDate(todayIso());
    if (d === 1) setDate(todayIso(new Date(Date.now() - 86_400_000)));
  }

  async function record(step: StepView, choice: "done" | "skipped" | "undone") {
    if (!workspace || !cycle || !view) return;
    setBusy(choice);
    setError(null);
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "itinerary_check",
        params: { cycle },
        payload: {
          step: step.id,
          status: choice,
          done_on: choice === "done" ? date : null,
          // « Fait autrement » : une étape faite, avec l'écart écrit en tête de l'observation.
          note: (result === "different" && choice === "done" ? `Fait autrement : ${note.trim()}` : note.trim()).slice(0, 500),
          client_created_at: new Date().toISOString(),
        },
        label: `${choice === "done" ? "Fait" : choice === "skipped" ? "Pas fait" : "Annulé"} : ${step.title} · ${view.cycle.parcel.agroid}`,
      });
      setQueued(sent.kind === "queued");
      setOpen(null);
      await load(sent.kind === "applied");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(
        e instanceof ApiError ? e.message : "Enregistrement impossible.",
      );
    } finally {
      setBusy(null);
    }
  }

  const pending = local.filter((l) => l.cycle === cycle).length;
  const total = view?.counts.total ?? 0;
  const pct = total
    ? Math.round(
        (((view?.counts.done ?? 0) + (view?.counts.skipped ?? 0)) / total) *
          100,
      )
    : 0;

  const harvest = harvestLine(view?.cycle.harvest);
  const current = view?.steps.find((x) => x.id === open) ?? null;
  const closed = current ? current.state === "done" || current.state === "skipped" : false;
  const needNote = result === "different" && !note.trim();
  return (
    <>
      <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <GreenBand bottom={28}>
          <View style={[formColumn, { width: "100%" }]}>
            <BandTitle
              title={view ? view.cycle.crop : "Itinéraire"}
              subtitle={
                view
                  ? [view.cycle.parcel.local_name || view.cycle.parcel.agroid, view.cycle.operator, view.cycle.unit ? `unité ${view.cycle.unit}` : ""]
                      .filter(Boolean)
                      .join(" · ")
                  : undefined
              }
              onBack={() => (router.canGoBack() ? router.back() : router.replace("/itineraire"))}
            />
            {view && view.name ? (
              <View style={{ marginTop: 18, gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={styles.bandTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
                    <View style={[styles.bandFill, { width: `${pct}%` }]} />
                  </View>
                  <T style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                    {view.counts.done + view.counts.skipped}/{total}
                  </T>
                </View>
                <T style={{ color: colors.onForestMuted, fontWeight: "700", fontSize: 13 }}>
                  {[view.stage ? `Stade attendu : ${view.stage}` : "", view.counts.late ? `${view.counts.late} en retard` : ""].filter(Boolean).join(" · ") ||
                    `${view.name} · v${view.version}`}
                </T>
              </View>
            ) : null}
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 12 }]}>
          {loading ? <ActivityIndicator color={colors.forest} /> : null}
          {!loading && missing ? (
            <Alert tone="warning">Ce cycle n&apos;est pas dans la copie du téléphone. Ouvrez les itinéraires avec du réseau pour la mettre à jour.</Alert>
          ) : null}
          {queued || pending ? (
            <Alert tone="info">{pending > 1 ? `${pending} saisies gardées` : "Saisie gardée"} sur le téléphone : envoi automatique au retour du réseau.</Alert>
          ) : null}
          {error && !open ? <Alert>{error}</Alert> : null}
          {view?.delays.map((d) => (
            <Alert key={d} tone="danger">
              {d}
            </Alert>
          ))}
          {harvest ? (
            <View style={styles.harvest}>
              <Wheat size={20} color={colors.forest} />
              <T style={{ flex: 1, fontWeight: "700" }}>{harvest}</T>
            </View>
          ) : null}
          {view && !view.name ? (
            <Panel>
              <T style={{ lineHeight: 21 }}>Pas encore d&apos;itinéraire validé pour cette culture dans votre zone. L&apos;équipe agronomique PEST AI le prépare.</T>
            </Panel>
          ) : null}
          {view?.steps.every((x) => x.state === "undated") ? (
            <Alert tone="warning">Indiquez la date de semis du cycle pour dater les étapes.</Alert>
          ) : null}

          {view && view.name ? (
            <View>
              {view.steps.map((st, i) => {
                const done = st.state === "done" || st.state === "skipped";
                const due = st.state === "now" || st.state === "late";
                const last = i === view.steps.length - 1;
                return (
                  <View key={st.id} style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ alignItems: "center", paddingTop: 16 }}>
                      <View
                        style={[
                          styles.node,
                          st.state === "done" && { backgroundColor: colors.leaf },
                          st.state === "skipped" && { backgroundColor: colors.lineStrong },
                          due && { backgroundColor: st.state === "late" ? colors.danger : colors.gold },
                        ]}
                      >
                        {st.state === "done" ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
                        {st.state === "skipped" ? <CircleSlash size={15} color="#fff" /> : null}
                        {due ? <Clock size={15} color={st.state === "late" ? "#fff" : colors.night} strokeWidth={2.6} /> : null}
                      </View>
                      {last ? null : <View style={styles.stem} />}
                    </View>
                    <Pressable
                      onPress={() => toggle(st.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${st.title}, ${stateLabel(st)}`}
                      style={({ pressed }) => [
                        styles.step,
                        due && { backgroundColor: st.state === "late" ? colors.dangerBg : colors.warningBg },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <T style={{ fontWeight: "700", fontSize: 15.5, color: st.state === "upcoming" || st.state === "undated" ? colors.muted : colors.ink }}>
                          {st.title}
                          {st.is_key ? "  " : ""}
                          {st.is_key ? <KeyRound size={13} color={colors.warning} /> : null}
                        </T>
                        <T style={{ color: STATE_COLOR[st.state], fontSize: 13, fontWeight: "700" }}>
                          {stateLabel(st)}
                          {st.doneOn ? ` · le ${shortDate(st.doneOn)}` : st.due ? ` · ${st.estimated ? "vers le " : ""}${shortDate(st.due)}` : ""}
                          {st.local ? " · pas encore envoyé" : ""}
                        </T>
                        {done ? (
                          <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }} numberOfLines={2}>
                            {st.note ? `« ${st.note} »` : "Sans observation"}
                          </T>
                        ) : null}
                      </View>
                      {done ? (
                        <Pill label={st.state === "done" ? "Validé" : "Pas fait"} tone={st.state === "done" ? "success" : "neutral"} Icon={st.state === "done" ? Check : undefined} />
                      ) : due ? (
                        <View style={styles.validate}>
                          <T style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>Valider</T>
                        </View>
                      ) : (
                        <ChevronRight size={18} color={colors.muted} />
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={Boolean(current)} transparent animationType="slide" onRequestClose={() => setOpen(null)}>
        <ModalFrame>
        <Pressable style={styles.scrim} onPress={() => setOpen(null)} accessibilityLabel="Fermer" />
        {current ? (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
            <View style={styles.grip} />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <View>
                <T style={{ fontSize: 20, fontWeight: "700" }}>{current.title}</T>
                <T style={{ color: colors.muted, fontWeight: "700", fontSize: 13, marginTop: 2 }}>
                  {[current.kind_label.toLowerCase() === current.title.toLowerCase() ? "" : current.kind_label, current.inputs, current.due ? `prévue le ${shortDate(current.due)}` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </T>
              </View>
              {current.instructions ? <T style={{ lineHeight: 21 }}>{current.instructions}</T> : null}
              {error ? <Alert>{error}</Alert> : null}
              {closed ? (
                <>
                  <Panel style={{ gap: 4 }}>
                    <T style={{ fontWeight: "700" }}>
                      {current.state === "done" ? "Validé" : "Pas fait"}
                      {current.doneOn ? ` le ${shortDate(current.doneOn)}` : ""}
                    </T>
                    <T style={{ color: colors.muted }}>{current.note ? `« ${current.note} »` : "Sans observation"}</T>
                  </Panel>
                  {current.fromCycle ? (
                    <T style={{ color: colors.muted, fontSize: 13.5 }}>Date enregistrée sur le cycle.</T>
                  ) : (
                    <Button
                      label="Annuler la saisie"
                      variant="secondary"
                      icon={<Undo2 size={18} color={colors.forest} />}
                      loading={busy === "undone"}
                      disabled={Boolean(busy)}
                      onPress={() => void record(current, "undone")}
                    />
                  )}
                </>
              ) : (
                <>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {(
                      [
                        ["done", "Fait", Check],
                        ["different", "Fait autrement", Pencil],
                        ["skipped", "Pas fait", X],
                      ] as const
                    ).map(([key, label, Icon]) => {
                      const on = result === key;
                      return (
                        <Pressable
                          key={key}
                          onPress={() => setResult(key)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                          style={[styles.choice, on && { backgroundColor: colors.forest }]}
                        >
                          <Icon size={22} color={on ? "#fff" : colors.forest} strokeWidth={2.2} />
                          <T style={{ fontSize: 13, fontWeight: "700", color: on ? "#fff" : colors.forest }}>{label}</T>
                        </Pressable>
                      );
                    })}
                  </View>
                  {result !== "skipped" ? (
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {(["Aujourd'hui", "Hier", "Autre jour"] as const).map((label, d) => (
                        <Pressable
                          key={label}
                          onPress={() => pickDay(d as 0 | 1 | 2)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: day === d }}
                          style={[styles.day, day === d && { backgroundColor: colors.gold }]}
                        >
                          <T style={{ fontSize: 14, fontWeight: "700", color: colors.night }}>{label}</T>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  {otherDay && result !== "skipped" ? <DateField label="Fait le" value={date} max={todayIso()} onChange={setDate} /> : null}
                  <T style={{ fontSize: 14, fontWeight: "700", color: colors.muted }}>
                    Observation {result === "different" ? <T style={{ color: colors.warning, fontWeight: "700" }}>· ce qui a changé</T> : <T style={{ color: colors.muted }}>· facultatif</T>}
                  </T>
                  <Input
                    value={note}
                    onChangeText={setNote}
                    placeholder={result === "different" ? "Ex. 2 sacs au lieu de 3, sol humide" : "Rien à signaler"}
                    maxLength={480}
                    multiline
                    accessibilityLabel="Observation"
                  />
                  <Button
                    label="Valider l'étape"
                    icon={<Check size={20} color="#fff" />}
                    loading={busy === "done" || busy === "skipped"}
                    disabled={Boolean(busy) || needNote || (result !== "skipped" && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayIso()))}
                    onPress={() => void record(current, result === "skipped" ? "skipped" : "done")}
                  />
                  {needNote ? <T style={{ color: colors.warning, fontSize: 13, fontWeight: "700" }}>Écrivez ce qui a été fait autrement.</T> : null}
                </>
              )}
            </ScrollView>
          </View>
        ) : null}
        </ModalFrame>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bandTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  bandFill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
  harvest: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.brand50, borderRadius: radius.lg, padding: 14 },
  node: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.subtle, alignItems: "center", justifyContent: "center" },
  stem: { flex: 1, width: 3, backgroundColor: colors.lineStrong, marginVertical: 3, borderRadius: 2 },
  step: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 62,
    marginBottom: 8,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.canvas,
    ...shadow.card,
  },
  validate: { height: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, backgroundColor: "rgba(11,25,41,0.45)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "88%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  grip: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginBottom: 14 },
  choice: { flex: 1, height: 68, borderRadius: radius.lg, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 4 },
  day: { flex: 1, height: 44, borderRadius: 14, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
});
