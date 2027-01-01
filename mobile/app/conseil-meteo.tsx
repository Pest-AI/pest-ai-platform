import { Redirect, useRouter } from "expo-router";
import { Check, CloudRain, MessageSquareText, Mic, RotateCcw, Search, Send, Smartphone, Sparkles, Square, Thermometer, Users, UserRound, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Pill } from "@/components/agent-ui";
import { IconField, TilePick } from "@/components/enrolment/kit";
import { CropArt, type CropArtKind } from "@/components/home-art";
import { CardHead, EmptyLine, SheetButton, SheetCard } from "@/components/sheet-ui";
import { Alert, T } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import {
  type Audience,
  audienceBody,
  audienceReady,
  type Day,
  dayLabel,
  forecastTotals,
  QUICK_ASKS,
  recipientsLabel,
  sendProblem,
  sendSource,
  smsHint,
  type Source,
} from "@/lib/climate-advice";
import { loadCropReferentials, type PickedProducer, searchProducers } from "@/lib/field-data";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { canRecord, clock, MAX_SECONDS, type Recorder, type Recording, startRecording, toBase64 } from "@/lib/voice-recorder";
import { deviceCell } from "@/lib/weather-position";
import { colors, radius } from "@/theme";

type Draft = components["schemas"]["ClimateDraft"];
type Sent = components["schemas"]["ClimateAdvice"];

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

/** ADR-0014 : conseil météo de la semaine, proposé par l'IA, relu et envoyé par l'agent. */
export default function ClimateAdviceScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [audience, setAudience] = useState<Audience>({ everyone: false, crop: "", producers: [] });
  const [picked, setPicked] = useState<PickedProducer[]>([]);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<PickedProducer[]>([]);
  const [crops, setCrops] = useState<{ code: string; name: string }[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [text, setText] = useState("");
  const [ask, setAsk] = useState("");
  const [bySms, setBySms] = useState(true);
  const [byApp, setByApp] = useState(true);
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ queued: boolean; who: string; voice: number | null } | null>(null);
  const [history, setHistory] = useState<Sent[]>([]);
  /** Sans réseau : l'agent écrit le conseil lui-même. */
  const [manual, setManual] = useState(false);
  // Lot C : message vocal en wolof de l'agent, avec la proposition wolof de l'IA comme aide.
  const [wolof, setWolof] = useState("");
  const [wolofAi, setWolofAi] = useState("");
  const [voice, setVoice] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const recorder = useRef<Recorder | null>(null);

  const fail = useCallback(
    (e: unknown, fallback: string) => {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : fallback);
    },
    [expire],
  );

  const loadHistory = useCallback(async () => {
    if (!workspace) return;
    try {
      setHistory((await cachedGet<Sent[]>(api, "/api/v1/climate-advice/", { workspace })).data);
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
    }
  }, [workspace, expire]);

  useEffect(() => {
    void loadHistory();
    if (!workspace) return;
    loadCropReferentials(api, workspace)
      .then((r) => setCrops(r.crops.map((c) => ({ code: c.code, name: c.name_fr }))))
      .catch(() => undefined);
  }, [workspace, loadHistory]);
  useEffect(() => () => recorder.current?.cancel(), []);

  useEffect(() => {
    if (!workspace || audience.everyone || query.trim().length < 2) {
      setFound([]);
      return;
    }
    const t = setTimeout(() => {
      searchProducers(api, workspace, query)
        .then((r) => setFound(r.filter((p) => !p.pending)))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(t);
  }, [query, workspace, audience.everyone]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace || workspace === "personal") return <Redirect href="/espaces" />;

  function toggle(p: PickedProducer) {
    const on = audience.producers.includes(p.id);
    setAudience((a) => ({ ...a, producers: on ? a.producers.filter((x) => x !== p.id) : [...a.producers, p.id] }));
    setPicked((list) => (on ? list.filter((x) => x.id !== p.id) : [...list, p]));
  }

  async function propose(instruction = "") {
    if (!workspace) return;
    setBusy("draft");
    setError(null);
    try {
      const cell = audience.everyone || audience.producers.length ? null : await deviceCell();
      if (!audience.everyone && !audience.producers.length && !cell) {
        setError("Choisissez des producteurs, ou activez la localisation pour la météo de votre zone.");
        return;
      }
      const d = await api.request<Draft>("/api/v1/climate-advice/draft/", {
        workspace,
        method: "POST",
        body: { ...audienceBody(audience), ...(cell ?? {}), instruction, previous: instruction ? text : "", wolof: true },
      });
      setDraft(d);
      // Le texte wolof déjà corrigé par l'agent n'est pas remplacé.
      if (d.wolof && (!wolof.trim() || wolof === wolofAi)) setWolof(d.wolof);
      setWolofAi(d.wolof);
      setSource(d.source as Source);
      setText(d.text);
      setAsk("");
    } catch (e) {
      if (e instanceof NetworkError) {
        setError("Pas de réseau : l'IA ne peut pas proposer. Écrivez le conseil vous-même, il partira au retour du réseau.");
        setSource(null);
        setManual(true);
      } else fail(e, "Proposition impossible.");
    } finally {
      setBusy(null);
    }
  }

  async function record() {
    setError(null);
    if (elapsed !== null) {
      recorder.current?.stop();
      return;
    }
    try {
      setVoice(null);
      setElapsed(0);
      recorder.current = await startRecording(setElapsed, (r) => {
        setVoice(r);
        setElapsed(null);
      });
    } catch {
      setElapsed(null);
      setError("Micro indisponible : autorisez le micro dans le navigateur.");
    }
  }

  async function send() {
    if (!workspace) return;
    const problem = sendProblem(text, bySms, byApp, audience);
    if (problem) return setError(problem);
    setBusy("send");
    setError(null);
    const who = audience.everyone ? (draft ? recipientsLabel(draft.recipients) : "toute la coopérative") : recipientsLabel(audience.producers.length);
    try {
      const audio = voice ? { data: await toBase64(voice.blob), mime: voice.mime, seconds: voice.seconds } : null;
      const sent = await submitOp(api, {
        workspace,
        entity_type: "climate_advice",
        params: {},
        payload: {
          ...audienceBody(audience),
          text: text.trim(),
          source: sendSource(source),
          ai_draft: source === "ai" && draft ? draft.text : "",
          by_sms: bySms,
          by_app: byApp,
          area_label: draft?.area_label ?? "",
          cell: draft?.cell ?? null,
          audio,
          wolof_script: voice ? wolof.trim() : "",
        },
        label: `Conseil météo · ${who}`,
      });
      setDone({ queued: sent.kind !== "applied", who, voice: voice?.seconds ?? null });
      if (sent.kind === "applied") void loadHistory();
    } catch (e) {
      fail(e, "Envoi impossible.");
    } finally {
      setBusy(null);
    }
  }

  function restart() {
    setDone(null);
    setDraft(null);
    setSource(null);
    setText("");
    setManual(false);
    setWolof("");
    setWolofAi("");
    setVoice(null);
  }

  const hint = smsHint(text);
  const totals = draft ? forecastTotals(draft.forecast as Day[]) : null;
  const edited = source === "ai" && draft && text.trim() !== draft.text.trim();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <GreenBand bottom={26}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle
            title="Conseil météo"
            subtitle="L'IA propose, vous relisez et envoyez"
            onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
          />
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 14 }]}>
        {done ? (
          <SheetCard>
            <CardHead
              art="weather"
              title={done.queued ? "Conseil gardé sur le téléphone" : "Conseil envoyé"}
              hint={done.queued ? "Il partira au retour du réseau" : `À ${done.who}`}
              right={<Pill label={done.queued ? "En attente" : "Envoyé"} tone={done.queued ? "warning" : "success"} Icon={done.queued ? undefined : Check} />}
            />
            <T style={styles.quote}>« {text.trim()} »</T>
            {done.voice ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Mic size={18} color={colors.forest} />
                <T style={{ fontWeight: "600" }}>Avec votre message vocal en wolof ({clock(done.voice)})</T>
              </View>
            ) : null}
            <SheetButton label="Nouveau conseil" tone="primary" onPress={restart} />
          </SheetCard>
        ) : (
          <>
            {error ? <Alert>{error}</Alert> : null}

            <SheetCard>
              <CardHead art="farmer" title="À qui ?" hint="Un producteur, un groupe ou toute la coopérative" />
              <TilePick
                label="Destinataires"
                options={[
                  ["some", "Des producteurs", UserRound],
                  ["all", "Toute la coopérative", Users],
                ]}
                value={audience.everyone ? "all" : "some"}
                onChange={(v) => setAudience((a) => ({ ...a, everyone: v === "all" }))}
                columns={2}
                height={76}
              />
              {audience.everyone ? (
                <View style={styles.chips}>
                  {[{ code: "", name: "Toutes les cultures" }, ...crops].map((c) => {
                    const on = audience.crop === c.code;
                    return (
                      <Pressable
                        key={c.code || "all"}
                        onPress={() => setAudience((a) => ({ ...a, crop: c.code }))}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        style={[styles.chip, on && styles.chipOn]}
                      >
                        {CROP_ART.has(c.code) ? <CropArt kind={c.code as CropArtKind} size={20} /> : null}
                        <T style={[styles.chipText, on && { color: colors.forest }]}>{c.name}</T>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <>
                  {picked.length ? (
                    <View style={styles.chips}>
                      {picked.map((p) => (
                        <Pressable key={p.id} onPress={() => toggle(p)} accessibilityRole="button" accessibilityLabel={`Retirer ${p.first_name} ${p.last_name}`} style={[styles.chip, styles.chipOn]}>
                          <T style={[styles.chipText, { color: colors.forest }]}>
                            {p.first_name} {p.last_name}
                          </T>
                          <X size={14} color={colors.forest} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  <IconField Icon={Search} label="Chercher un producteur" placeholder="Nom, village ou code" value={query} onChangeText={setQuery} autoCorrect={false} />
                  {found.map((p) => {
                    const on = audience.producers.includes(p.id);
                    return (
                      <Pressable key={p.id} onPress={() => toggle(p)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={styles.row}>
                        <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T style={{ fontWeight: "600" }} numberOfLines={1}>
                            {p.first_name} {p.last_name}
                          </T>
                          <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
                            {[p.locality_text, p.producer_code].filter(Boolean).join(" · ")}
                          </T>
                        </View>
                      </Pressable>
                    );
                  })}
                  {!picked.length && !found.length ? <EmptyLine>Sans producteur choisi, l&apos;IA prend la météo de votre position.</EmptyLine> : null}
                </>
              )}
              <SheetButton
                label={draft ? "Nouvelle proposition" : "Proposer un conseil"}
                tone={draft ? "tonal" : "primary"}
                icon={<Sparkles size={18} color={draft ? colors.forest : "#fff"} />}
                busy={busy === "draft"}
                onPress={() => void propose()}
              />
            </SheetCard>

            {draft && totals ? (
              <SheetCard>
                <CardHead art="weather" title="Météo des 7 jours" hint={draft.area_label} />
                <View style={styles.week}>
                  {(draft.forecast as Day[]).map((d) => (
                    <View key={d.day} style={styles.day}>
                      <T style={styles.dayName}>{dayLabel(d.day)}</T>
                      <CloudRain size={16} color={(d.rain_mm ?? 0) >= 1 ? colors.forest : "#B8C0BC"} />
                      <T style={styles.dayVal}>{d.rain_mm != null ? `${Math.round(d.rain_mm)}` : "–"}</T>
                      <T style={styles.dayTemp}>{d.tmax_c != null ? `${Math.round(d.tmax_c)}°` : "–"}</T>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                  <Pill label={`Pluie : ${totals.rain} mm`} tone="info" Icon={CloudRain} />
                  {totals.peak != null ? <Pill label={`Jusqu'à ${totals.peak} °C`} tone={totals.peak >= 40 ? "orange" : "neutral"} Icon={Thermometer} /> : null}
                </View>
              </SheetCard>
            ) : null}

            {draft || manual ? (
                <SheetCard>
                  <CardHead
                    art="notes"
                    title="Le conseil"
                    hint="Relisez et modifiez si besoin"
                    right={
                      source ? (
                        <Pill
                          label={edited ? "Modifié par vous" : source === "ai" ? "Proposé par l'IA" : "Texte automatique"}
                          tone={edited ? "forest" : source === "ai" ? "warning" : "neutral"}
                          Icon={source === "ai" && !edited ? Sparkles : undefined}
                        />
                      ) : null
                    }
                  />
                  <TextInput
                    value={text}
                    onChangeText={setText}
                    multiline
                    maxLength={300}
                    placeholder="Ex. : Pluie annoncée jeudi : semez juste après."
                    placeholderTextColor="#8A9AA6"
                    accessibilityLabel="Texte du conseil"
                    style={styles.editor}
                  />
                  <T style={[styles.counter, hint.over && { color: colors.danger }]}>{hint.label}</T>
                  {draft ? (
                    <>
                      <T style={styles.label}>Demander à l&apos;IA</T>
                      <View style={styles.chips}>
                        {QUICK_ASKS.map((q) => (
                          <Pressable key={q} onPress={() => void propose(q)} disabled={busy !== null} accessibilityRole="button" style={styles.chip}>
                            <T style={styles.chipText}>{q}</T>
                          </Pressable>
                        ))}
                      </View>
                      <IconField
                        Icon={MessageSquareText}
                        label="Autre demande"
                        placeholder="Ex. : parle du vent de sable"
                        value={ask}
                        onChangeText={setAsk}
                        onSubmitEditing={() => ask.trim() && void propose(ask.trim())}
                        returnKeyType="send"
                      />
                      {ask.trim() ? <SheetButton label="Demander" icon={<Sparkles size={18} color={colors.forest} />} busy={busy === "draft"} onPress={() => void propose(ask.trim())} /> : null}
                    </>
                  ) : null}
                </SheetCard>
            ) : null}

            {draft || manual ? (
              <SheetCard>
                <CardHead art="farmer" title="Message vocal en wolof" hint="Votre voix, écoutée dans l'app du producteur" />
                {canRecord() ? (
                  <>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T style={[styles.label, { marginBottom: 0, flex: 1 }]}>Texte à lire (facultatif)</T>
                      {wolofAi && wolof === wolofAi ? <Pill label="Brouillon de l'IA · à corriger" tone="warning" Icon={Sparkles} /> : null}
                    </View>
                    <TextInput
                      value={wolof}
                      onChangeText={setWolof}
                      multiline
                      maxLength={600}
                      placeholder="Écrivez ou corrigez ce que vous allez dire en wolof"
                      placeholderTextColor="#8A9AA6"
                      accessibilityLabel="Texte wolof à lire"
                      style={[styles.editor, { minHeight: 120, fontSize: 16 }]}
                    />
                    {voice && elapsed === null ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <VoiceBubble url={voice.url} seconds={voice.seconds} tint={colors.forest} />
                        </View>
                        <Pressable onPress={() => void record()} accessibilityRole="button" accessibilityLabel="Recommencer l'enregistrement" style={styles.redo}>
                          <RotateCcw size={20} color={colors.forest} />
                        </Pressable>
                        <Pressable onPress={() => setVoice(null)} accessibilityRole="button" accessibilityLabel="Supprimer l'enregistrement" style={styles.redo}>
                          <X size={20} color={colors.danger} />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => void record()}
                        accessibilityRole="button"
                        accessibilityLabel={elapsed !== null ? "Arrêter l'enregistrement" : "Enregistrer le message vocal"}
                        style={[styles.mic, elapsed !== null && { backgroundColor: colors.danger }]}
                      >
                        {elapsed !== null ? <Square size={20} color="#fff" fill="#fff" /> : <Mic size={24} color="#fff" />}
                        <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>
                          {elapsed !== null ? `Arrêter · ${clock(elapsed)} / ${clock(MAX_SECONDS)}` : "Enregistrer ma voix"}
                        </T>
                      </Pressable>
                    )}
                    <T style={styles.small}>Le SMS garde le texte écrit ; la voix s&apos;écoute dans l&apos;application.</T>
                  </>
                ) : (
                  <EmptyLine>L&apos;enregistrement n&apos;est pas disponible sur ce téléphone : le conseil partira écrit.</EmptyLine>
                )}
              </SheetCard>
            ) : null}

            {(draft || manual) && text.trim() ? (
              <SheetCard>
                <CardHead art="report" title="Envoyer par" hint="SMS seulement à ceux qui n'ont pas les notifications de l'app" />
                <TilePick
                  label="Canaux"
                  options={[
                    ["sms", "SMS", MessageSquareText],
                    ["app", "Application", Smartphone],
                  ]}
                  value={[...(bySms ? ["sms" as const] : []), ...(byApp ? ["app" as const] : [])]}
                  onChange={(v) => (v === "sms" ? setBySms((x) => !x) : setByApp((x) => !x))}
                  columns={2}
                  height={72}
                  check
                />
                {draft && audience.everyone ? (
                  <T style={styles.small}>
                    {recipientsLabel(draft.recipients)}, dont {draft.with_app} avec l&apos;application.
                  </T>
                ) : null}
                <SheetButton
                  label={`Envoyer à ${audience.everyone ? (draft ? recipientsLabel(draft.recipients) : "la coopérative") : recipientsLabel(audience.producers.length)}`}
                  tone="primary"
                  icon={<Send size={18} color="#fff" />}
                  busy={busy === "send"}
                  disabled={!audienceReady(audience) || elapsed !== null}
                  onPress={() => void send()}
                />
              </SheetCard>
            ) : null}
          </>
        )}

        <SheetCard>
          <CardHead art="cycle" title="Derniers envois" />
          {history.length ? (
            history.slice(0, 5).map((h, i) => (
              <View key={h.id} style={[styles.hist, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <T numberOfLines={2} style={{ lineHeight: 20 }}>
                  {h.text}
                </T>
                {h.has_audio ? <VoiceBubble path={`/api/v1/climate-advice/${h.id}/audio/`} workspace={workspace} seconds={h.audio_seconds} tint={colors.forest} onExpired={expire} /> : null}
                <T style={styles.small}>
                  {new Date(h.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {recipientsLabel(h.recipients)}
                  {h.sms_queued ? ` · ${h.sms_queued} SMS` : ""}
                  {h.app_sent ? ` · ${h.app_sent} dans l'app` : ""}
                </T>
              </View>
            ))
          ) : (
            <EmptyLine>Aucun conseil météo envoyé pour l&apos;instant.</EmptyLine>
          )}
        </SheetCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.canvas },
  chipOn: { borderColor: colors.forest, backgroundColor: colors.brand50 },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  week: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 3, flex: 1 },
  dayName: { fontSize: 12, fontWeight: "600", color: colors.muted },
  dayVal: { fontSize: 13, fontWeight: "600" },
  dayTemp: { fontSize: 12, color: colors.muted },
  editor: { minHeight: 110, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, padding: 14, fontSize: 17, lineHeight: 24, color: colors.ink, textAlignVertical: "top", fontFamily: "Outfit_500Medium" },
  counter: { fontSize: 13, color: colors.muted, marginTop: -6, textAlign: "right" },
  label: { fontSize: 14, fontWeight: "600", color: colors.muted, marginBottom: -6 },
  small: { fontSize: 13, color: colors.muted },
  quote: { fontStyle: "italic", lineHeight: 22, fontSize: 16 },
  hist: { gap: 6, paddingVertical: 10 },
  mic: { height: 54, borderRadius: 27, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  redo: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
