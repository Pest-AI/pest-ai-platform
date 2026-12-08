import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { CalendarPlus, Check, Mic, Phone, Send, Square, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Initials, Pill, RoundButton } from "@/components/agent-ui";
import { setHelpCount } from "@/components/bottom-nav";
import { Alert, T, fontFor, initialsOf } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { cachedGet } from "@/lib/offline-cache";
import { type HelpRequest, telLink } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { type Recorder, type Recording, canRecord, clock, startRecording, toBase64 } from "@/lib/voice-recorder";
import { colors, radius } from "@/theme";

/** Réponses rapides : un toucher remplit la réponse, l'agent peut la modifier. */
export const QUICK_REPLIES = [
  "Je passe vous voir demain.",
  "Envoyez-moi une photo de la plante malade.",
  "Arrosez le matin, au pied des plants.",
  "Ne traitez pas avant ma visite.",
];

/**
 * Conversation avec un producteur (lot 19D, maquette « Répondre au producteur ») : son message
 * (vocal, transcription, résumé), puis la réponse de l'agent, écrite ou vocale, dans sa langue.
 */
export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [req, setReq] = useState<HelpRequest | null>(null);
  const [text, setText] = useState("");
  const [recording, setRecording] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    if (!workspace || !id) return;
    try {
      const r = await cachedGet<HelpRequest[]>(api, "/api/v1/help-requests/", { workspace });
      const found = r.data.find((x) => x.id === id) ?? null;
      setReq(found);
      setMissing(!found);
      setHelpCount(r.data.filter((x) => x.status === "open").length);
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else setMissing(true);
    }
  }, [workspace, id, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => () => recorder.current?.cancel(), []);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const [first = "", ...rest] = (req?.producer.name ?? "").split(" ");
  const open = req?.status === "open";
  const recordingNow = elapsed !== null;

  async function record() {
    setError(null);
    if (recordingNow) {
      recorder.current?.stop();
      return;
    }
    try {
      setRecording(null);
      setElapsed(0);
      recorder.current = await startRecording(setElapsed, (r) => {
        setRecording(r);
        setElapsed(null);
      });
    } catch {
      setElapsed(null);
      setError("Micro indisponible : autorisez le micro dans le navigateur.");
    }
  }

  async function send() {
    if (!req || !workspace || busy) return;
    setBusy(true);
    setError(null);
    try {
      const audio = recording ? { data: await toBase64(recording.blob), mime: recording.mime, seconds: recording.seconds } : undefined;
      await api.request(`/api/v1/help-requests/${req.id}/handle/`, {
        method: "POST",
        body: { reply: text.trim().slice(0, 2000), ...(audio ? { audio } : {}) },
        workspace,
      });
      setText("");
      setRecording(null);
      await load();
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else if (e instanceof NetworkError) setError("Pas de réseau : la réponse n'est pas partie. Réessayez au retour du réseau.");
      else setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(text.trim() || recording);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <GreenBand bottom={18}>
        <BandTitle
          title={req?.producer.name ?? "Conversation"}
          subtitle={req ? [req.parcel?.local_name || req.parcel?.agroid, req.topic_label].filter(Boolean).join(" · ") : undefined}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/demandes"))}
          right={req?.producer.phone ? <RoundButton Icon={Phone} gold label={`Appeler ${req.producer.name}`} onPress={() => void Linking.openURL(telLink(req.producer.phone))} /> : undefined}
        />
      </GreenBand>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
        {!req && !missing ? <ActivityIndicator color={colors.forest} style={{ marginTop: 24 }} /> : null}
        {missing ? <Alert tone="info">Cette demande n&apos;est pas sur le téléphone. Ouvrez les demandes avec du réseau.</Alert> : null}
        {req ? (
          <>
            <T style={styles.day}>{new Date(req.created_at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</T>
            <View style={[styles.bubble, styles.theirs]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Initials text={initialsOf(first, rest.join(" "))} seed={req.producer.id} size={28} />
                <Pill label={req.topic_label} tone={req.topic === "plant" ? "danger" : "info"} />
              </View>
              {req.message ? <T style={styles.msg}>« {req.message} »</T> : null}
              {req.has_audio ? (
                <VoiceBubble path={`/api/v1/help-requests/${req.id}/audio/`} workspace={workspace} seconds={req.audio_seconds} onExpired={expire} />
              ) : null}
              {req.summary ? (
                <View style={{ gap: 2 }}>
                  <T style={{ fontSize: 14, fontWeight: "700", lineHeight: 20 }}>« {req.summary} »</T>
                  <T style={styles.meta}>Résumé en français du message vocal</T>
                </View>
              ) : null}
              {req.transcript ? (
                <T style={[styles.meta, { fontWeight: "400" }]} numberOfLines={4}>
                  Wolof : {req.transcript}
                </T>
              ) : req.voice_status === "pending" ? (
                <T style={styles.meta}>Transcription en cours…</T>
              ) : null}
              <T style={styles.meta}>il y a {ago(req.created_at)}</T>
            </View>

            {!open ? (
              <View style={[styles.bubble, styles.mine]}>
                {req.reply ? <T style={[styles.msg, { color: "#fff" }]}>{req.reply}</T> : null}
                {req.has_reply_audio ? (
                  <VoiceBubble path={`/api/v1/help-requests/${req.id}/reply-audio/`} workspace={workspace} seconds={req.reply_audio_seconds} tint="#7FD18A" dark onExpired={expire} />
                ) : null}
                <T style={[styles.meta, { color: colors.onForestMuted, textAlign: "right" }]}>
                  {req.handled_by}
                  {req.handled_at ? ` · il y a ${ago(req.handled_at)}` : ""}
                </T>
              </View>
            ) : null}
            {!open ? (
              <View style={styles.doneNote}>
                <Check size={18} color={colors.success} />
                <T style={{ flex: 1, fontWeight: "700", color: colors.success }}>Réponse envoyée au producteur.</T>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {req && open ? (
        <View style={[styles.composer, { paddingBottom: insets.bottom + 12 }]}>
          {error ? <Alert>{error}</Alert> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {req.parcel ? (
              <Pressable
                onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: req.parcel?.id ?? "" } })}
                accessibilityRole="button"
                style={styles.chip}
              >
                <CalendarPlus size={16} color={colors.forest} />
                <T style={styles.chipText}>Visite</T>
              </Pressable>
            ) : null}
            {QUICK_REPLIES.map((q) => (
              <Pressable key={q} onPress={() => setText(q)} accessibilityRole="button" style={styles.chip}>
                <T style={styles.chipText} numberOfLines={1}>
                  {q}
                </T>
              </Pressable>
            ))}
          </ScrollView>
          {recording ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <VoiceBubble url={recording.url} seconds={recording.seconds} tint={colors.forest} />
              </View>
              <Pressable onPress={() => setRecording(null)} accessibilityRole="button" accessibilityLabel="Supprimer le vocal" style={styles.trash}>
                <Trash2 size={20} color={colors.danger} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.bar}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={recordingNow ? `● Enregistre… ${clock(elapsed ?? 0)}` : "Écrire ou parler"}
              placeholderTextColor={recordingNow ? colors.danger : colors.muted}
              multiline
              maxLength={2000}
              accessibilityLabel="Réponse écrite"
              style={[styles.input, fontFor("700"), Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
            />
            {canRecord() ? (
              <Pressable
                onPress={() => void record()}
                accessibilityRole="button"
                accessibilityLabel={recordingNow ? "Arrêter l'enregistrement" : "Répondre par la voix"}
                style={[styles.round, { backgroundColor: recordingNow ? colors.danger : colors.brand50 }]}
              >
                {recordingNow ? <Square size={20} color="#fff" fill="#fff" /> : <Mic size={24} color={colors.forest} />}
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => void send()}
              disabled={!ready || busy || recordingNow}
              accessibilityRole="button"
              accessibilityLabel="Envoyer la réponse"
              style={[styles.round, { backgroundColor: ready && !recordingNow ? colors.forest : colors.lineStrong }]}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Send size={22} color="#fff" />}
            </Pressable>
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  day: { textAlign: "center", fontSize: 12, fontWeight: "700", color: colors.muted, textTransform: "capitalize" },
  bubble: { maxWidth: "88%", padding: 12, gap: 8 },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.canvas, borderRadius: 22, borderBottomLeftRadius: 6 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.forest, borderRadius: 22, borderBottomRightRadius: 6, minWidth: "60%" },
  msg: { fontSize: 15, fontWeight: "700", lineHeight: 21 },
  meta: { fontSize: 11, fontWeight: "700", color: colors.muted },
  doneNote: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.brand50, borderRadius: radius.lg, padding: 12 },
  composer: { backgroundColor: colors.surface, paddingHorizontal: 12, paddingTop: 10, gap: 10, borderTopWidth: 1, borderTopColor: colors.line },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.canvas, flexDirection: "row", alignItems: "center", gap: 6, maxWidth: 260 },
  chipText: { fontSize: 13, fontWeight: "700", color: colors.forest },
  bar: { flexDirection: "row", alignItems: "flex-end", gap: 8, backgroundColor: colors.canvas, borderRadius: 24, padding: 6, paddingLeft: 16 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, fontSize: 15, color: colors.ink, paddingVertical: 12 },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  trash: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center" },
});
