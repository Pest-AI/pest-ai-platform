import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  ArrowLeft,
  Check,
  CircleSlash,
  KeyRound,
  Undo2,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/date-field";
import { Alert, Button, Card, Input, T } from "@/components/ui";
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
import { colors, radius } from "@/theme";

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
    setError(null);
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
          note: note.trim().slice(0, 500),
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
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={[
        formColumn,
        {
          padding: 16,
          paddingTop: insets.top + 12,
          gap: 14,
          paddingBottom: 120,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.bar}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/itineraire")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T
            style={{ fontSize: 20, fontWeight: "700" }}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {view ? view.cycle.crop : "Itinéraire"}
          </T>
          {view ? (
            <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
              <T mono style={{ color: colors.muted, fontSize: 13 }}>
                {view.cycle.parcel.agroid}
              </T>
              {view.cycle.operator ? ` · ${view.cycle.operator}` : ""}
              {view.cycle.unit ? ` · unité ${view.cycle.unit}` : ""}
            </T>
          ) : null}
        </View>
      </View>

      {loading ? <ActivityIndicator color={colors.forest} /> : null}
      {!loading && missing ? (
        <Alert tone="warning">
          Ce cycle n&apos;est pas dans la copie du téléphone. Ouvrez les
          itinéraires avec du réseau pour la mettre à jour.
        </Alert>
      ) : null}
      {queued || pending ? (
        <Alert tone="info">
          {pending > 1 ? `${pending} saisies gardées` : "Saisie gardée"} sur le
          téléphone : envoi automatique au retour du réseau.
        </Alert>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}

      {view && (view.stage || view.delays.length || harvest) ? (
        <Card style={styles.card}>
          {view.stage ? (
            <T style={{ fontSize: 15 }}>
              <T style={{ color: colors.muted, fontSize: 15 }}>
                Stade attendu :{" "}
              </T>
              <T style={{ fontWeight: "700", fontSize: 15 }}>{view.stage}</T>
            </T>
          ) : null}
          {view.delays.map((d) => (
            <T
              key={d}
              style={{ color: colors.danger, fontWeight: "700", fontSize: 14 }}
            >
              {d}
            </T>
          ))}
          {harvest ? <T style={{ fontSize: 14 }}>{harvest}</T> : null}
          {view.cycle.commune ? (
            <T style={{ color: colors.muted, fontSize: 13 }}>
              Commune : {view.cycle.commune}
            </T>
          ) : null}
        </Card>
      ) : null}

      {view && !view.name ? (
        <Card style={styles.card}>
          <T style={{ lineHeight: 21 }}>
            Pas encore d&apos;itinéraire validé pour cette culture dans votre
            zone. L&apos;équipe agronomique PEST AI le prépare.
          </T>
        </Card>
      ) : null}

      {view && view.name ? (
        <>
          <Card style={styles.card}>
            <T style={{ fontWeight: "700" }}>
              {view.name}{" "}
              <T style={{ color: colors.muted, fontSize: 13 }}>
                v{view.version}
              </T>
            </T>
            <View
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: pct }}
            >
              <View style={[styles.fill, { width: `${pct}%` }]} />
            </View>
            <T style={{ color: colors.muted, fontSize: 13.5 }}>
              {view.counts.done + view.counts.skipped}/{total} étapes
              {view.counts.late ? (
                <T
                  style={{
                    color: colors.danger,
                    fontWeight: "700",
                    fontSize: 13.5,
                  }}
                >
                  {" "}
                  · {view.counts.late} en retard
                </T>
              ) : null}
            </T>
            {view.steps.some((s) => s.estimated) ? (
              <T style={{ color: colors.muted, fontSize: 13 }}>
                Dates estimées depuis le semis prévu.
              </T>
            ) : null}
            {view.steps.every((s) => s.state === "undated") ? (
              <T style={{ color: colors.warning, fontSize: 13 }}>
                Indiquez la date de semis du cycle pour dater les étapes.
              </T>
            ) : null}
          </Card>

          <View style={{ gap: 10 }}>
            {view.steps.map((s) => {
              const expanded = open === s.id;
              const closed = s.state === "done" || s.state === "skipped";
              return (
                <View
                  key={s.id}
                  style={[
                    styles.step,
                    s.state === "late" && { borderColor: colors.danger },
                  ]}
                >
                  <Pressable
                    onPress={() => toggle(s.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    accessibilityLabel={`${s.title}, ${stateLabel(s)}`}
                    style={styles.stepHead}
                  >
                    <View
                      style={[
                        styles.dot,
                        { borderColor: STATE_COLOR[s.state] },
                        s.state === "done" && {
                          backgroundColor: colors.success,
                        },
                      ]}
                    >
                      {s.state === "done" ? (
                        <Check size={16} color="#fff" />
                      ) : null}
                      {s.state === "skipped" ? (
                        <CircleSlash size={16} color={colors.muted} />
                      ) : null}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontWeight: "700", fontSize: 15.5 }}>
                        {s.title}
                        {s.is_key ? "  " : ""}
                        {s.is_key ? (
                          <KeyRound size={13} color={colors.warning} />
                        ) : null}
                      </T>
                      <T
                        style={{ color: STATE_COLOR[s.state], fontSize: 13.5 }}
                      >
                        {stateLabel(s)}
                        {s.doneOn
                          ? ` · le ${shortDate(s.doneOn)}`
                          : s.due
                            ? ` · ${s.estimated ? "vers le " : ""}${shortDate(s.due)}`
                            : ""}
                        {s.local ? " · pas encore envoyé" : ""}
                      </T>
                    </View>
                  </Pressable>
                  {expanded ? (
                    <View style={{ gap: 10, paddingTop: 4 }}>
                      <T style={{ color: colors.muted, fontSize: 13.5 }}>
                        {[
                          s.kind_label.toLowerCase() === s.title.toLowerCase()
                            ? ""
                            : s.kind_label,
                          s.inputs,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </T>
                      {s.instructions ? (
                        <T style={{ lineHeight: 21 }}>{s.instructions}</T>
                      ) : null}
                      {closed ? (
                        s.fromCycle ? (
                          <T style={{ color: colors.muted, fontSize: 13.5 }}>
                            Date enregistrée sur le cycle.
                          </T>
                        ) : (
                          <Button
                            label="Annuler la saisie"
                            variant="secondary"
                            icon={<Undo2 size={18} color={colors.forest} />}
                            loading={busy === "undone"}
                            disabled={Boolean(busy)}
                            onPress={() => void record(s, "undone")}
                          />
                        )
                      ) : (
                        <>
                          {otherDay ? (
                            <View style={{ gap: 8 }}>
                              <T style={{ fontWeight: "700" }}>Fait le</T>
                              <DateField
                                label="Date"
                                value={date}
                                max={todayIso()}
                                onChange={setDate}
                              />
                            </View>
                          ) : null}
                          <Input
                            value={note}
                            onChangeText={setNote}
                            placeholder="Remarque (facultatif)"
                            maxLength={500}
                            accessibilityLabel="Remarque"
                          />
                          <Button
                            label={
                              otherDay
                                ? "Enregistrer : fait"
                                : "Fait aujourd'hui"
                            }
                            icon={<Check size={20} color="#fff" />}
                            loading={busy === "done"}
                            disabled={
                              Boolean(busy) ||
                              !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                              date > todayIso()
                            }
                            onPress={() => void record(s, "done")}
                          />
                          {!otherDay ? (
                            <Button
                              label="Fait un autre jour"
                              variant="secondary"
                              disabled={Boolean(busy)}
                              onPress={() => setOtherDay(true)}
                            />
                          ) : null}
                          <Button
                            label="Pas fait"
                            variant="ghost"
                            loading={busy === "skipped"}
                            disabled={Boolean(busy)}
                            onPress={() => void record(s, "skipped")}
                          />
                        </>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  card: { padding: 16, gap: 10 },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.subtle,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.leaf },
  step: {
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
  },
  stepHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
