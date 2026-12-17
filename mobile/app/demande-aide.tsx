import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronLeft, CircleHelp, Mic, Pencil, Square, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { TOPIC_ICONS } from "@/components/topic-icons";
import { Alert, T, fontFor } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { submit as submitOp } from "@/lib/outbox";
import { HELP_TOPICS, type Lang, topicLabel } from "@/lib/producer";
import { producerLang } from "@/lib/producer-lang";
import { useSession } from "@/lib/session";
import { MAX_SECONDS, type Recorder, type Recording, canRecord, clock, startRecording, toBase64 } from "@/lib/voice-recorder";
import { colors, shadow } from "@/theme";

/**
 * Demander de l'aide (lot 20D) : de grosses tuiles pour le sujet, puis le gros bouton micro pour
 * parler (2 minutes au plus) ou, au choix, quelques mots écrits. L'envoi passe par la file
 * d'envoi : sans réseau, la demande part au retour du réseau.
 */
export default function AskHelpScreen() {
  const { status, workspace, me, expire } = useSession();
  const params = useLocalSearchParams<{ sujet?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("fr");
  const [topic, setTopic] = useState(params.sujet && HELP_TOPICS.some((h) => h.code === params.sujet) ? params.sujet : "");
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState("");
  const [recording, setRecording] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<"applied" | "queued" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const voice = canRecord();
  const wo = lang === "wo";

  useEffect(() => {
    void producerLang(me?.preferred_language).then(setLang);
  }, [me?.preferred_language]);
  useEffect(() => () => recorder.current?.cancel(), []);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/aide"));

  const record = async () => {
    setError(null);
    try {
      setElapsed(0);
      recorder.current = await startRecording(setElapsed, (r) => {
        recorder.current = null;
        setElapsed(null);
        setRecording(r);
      });
    } catch {
      setElapsed(null);
      setWriting(true);
      setError(wo ? "Mikoro bi du dox. Bindal sa laaj." : "Micro indisponible : autorisez-le, ou écrivez votre message.");
    }
  };

  const drop = () => {
    if (recording) URL.revokeObjectURL(recording.url);
    setRecording(null);
  };

  const send = async () => {
    if (!topic || elapsed !== null) return;
    setSending(true);
    setError(null);
    try {
      const r = await submitOp(api, {
        workspace,
        entity_type: "help_request",
        params: {},
        payload: {
          topic,
          message: message.trim().slice(0, 2000),
          client_created_at: new Date().toISOString(),
          ...(recording ? { audio: { data: await toBase64(recording.blob), mime: recording.mime, seconds: recording.seconds } } : {}),
        },
        label: `Demande d'aide${recording ? " vocale" : ""} : ${topicLabel(topic, "fr")}`,
      });
      drop();
      setSent(r.kind === "applied" ? "applied" : "queued");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setSending(false);
    }
  };

  // ── Envoyé ─────────────────────────────────────────────────────────────
  if (sent) {
    return (
      <View style={[styles.done, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]}>
        <View style={[formColumn, { flex: 1, alignItems: "center", gap: 16, paddingHorizontal: 24 }]}>
          <View style={styles.doneIcon}>
            <Check size={54} color={colors.night} strokeWidth={3} />
          </View>
          <T style={{ color: "#fff", fontSize: 26, fontWeight: "700", textAlign: "center" }}>{sent === "applied" ? "Demande envoyée" : "Demande gardée"}</T>
          <T style={{ color: colors.onForestMuted, fontSize: 16, fontWeight: "700", textAlign: "center", lineHeight: 23 }}>
            {sent === "applied"
              ? wo
                ? "Sa laaj yónnee nañu ko. Sa ajaa dina la woo."
                : "Votre agent a été prévenu. Sa réponse arrivera dans Messages."
              : wo
                ? "Sa laaj denc nañu ko : dina dem bu rezo bi délloo."
                : "Pas de réseau : elle partira toute seule au retour du réseau."}
          </T>
        </View>
        <View style={[formColumn, { paddingHorizontal: 20, width: "100%" }]}>
          <Pressable onPress={() => router.replace("/aide")} accessibilityRole="button" style={[styles.cta, { backgroundColor: colors.gold }]}>
            <T style={{ color: colors.night, fontSize: 18, fontWeight: "700" }}>Voir mes messages</T>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
          <View style={[formColumn, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
            <RoundButton Icon={ChevronLeft} label="Retour" onPress={back} />
            <T style={{ flex: 1, color: "#fff", fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
              {wo ? "Laaj ndimbal" : "Demander de l'aide"}
            </T>
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -36, gap: 14 }]}>
          <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Sujet de la demande">
            {HELP_TOPICS.map((h) => {
              const Icon = TOPIC_ICONS[h.code] ?? CircleHelp;
              const on = topic === h.code;
              return (
                <Pressable key={h.code} onPress={() => setTopic(h.code)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.tile, h.code === "other" && { flexBasis: "100%" }, on && styles.tileOn]}>
                  <View style={[styles.tIcon, on && { backgroundColor: colors.gold }]}>
                    <Icon size={26} color={on ? colors.night : colors.forest} strokeWidth={2} />
                  </View>
                  <T style={{ fontSize: 15, fontWeight: "700", textAlign: "center", color: on ? "#fff" : colors.ink }} numberOfLines={2}>
                    {h[lang]}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {topic ? (
            <View style={styles.voice}>
              {elapsed !== null ? (
                <>
                  <T style={{ fontSize: 15, fontWeight: "700", color: colors.danger }} accessibilityLiveRegion="polite">
                    {wo ? "Mu ngi denc" : "Enregistrement"} {clock(elapsed)} / {clock(MAX_SECONDS)}
                  </T>
                  <Pressable onPress={() => recorder.current?.stop()} accessibilityRole="button" accessibilityLabel="Arrêter l'enregistrement" style={[styles.bigMic, { backgroundColor: colors.danger, borderColor: colors.dangerBg }]}>
                    <Square size={34} color="#fff" fill="#fff" />
                  </Pressable>
                  <T style={{ color: colors.muted, fontWeight: "700" }}>Touchez pour arrêter</T>
                </>
              ) : recording ? (
                <View style={{ alignSelf: "stretch", gap: 10 }}>
                  <T style={{ fontSize: 15, fontWeight: "700" }}>{wo ? "Sa baat" : "Votre message vocal"}</T>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <VoiceBubble url={recording.url} seconds={recording.seconds} tint={colors.forest} />
                    </View>
                    <Pressable onPress={drop} accessibilityRole="button" accessibilityLabel="Effacer et recommencer" style={styles.trash}>
                      <Trash2 size={22} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ) : voice ? (
                <>
                  <Pressable onPress={() => void record()} accessibilityRole="button" accessibilityLabel="Parler à mon agent" style={styles.bigMic}>
                    <Mic size={40} color={colors.night} />
                  </Pressable>
                  <T style={{ fontSize: 16, fontWeight: "700" }}>{wo ? "Wax sa laaj (baat)" : "Touchez et parlez"}</T>
                  <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }}>2 minutes au plus, en wolof ou en français</T>
                </>
              ) : null}
              {!writing && elapsed === null ? (
                <Pressable onPress={() => setWriting(true)} accessibilityRole="button" style={styles.write}>
                  <Pencil size={18} color={colors.forest} />
                  <T style={{ color: colors.forest, fontWeight: "700" }}>{voice ? "Ou écrire quelques mots" : "Écrire votre message"}</T>
                </Pressable>
              ) : null}
              {writing ? (
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder={wo ? "Waxal sa laaj (bu la neexee)" : "Votre message (facultatif)"}
                  placeholderTextColor="#8A9AA6"
                  multiline
                  maxLength={2000}
                  accessibilityLabel="Votre message"
                  style={[styles.input, fontFor("400")]}
                />
              ) : null}
            </View>
          ) : (
            <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center", marginTop: 6 }}>Choisissez d'abord le sujet</T>
          )}
          {error ? <Alert>{error}</Alert> : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={formColumn}>
          <Pressable onPress={() => void send()} disabled={!topic || elapsed !== null || sending} accessibilityRole="button" accessibilityState={{ disabled: !topic || elapsed !== null }} style={[styles.cta, (!topic || elapsed !== null) && { opacity: 0.45 }]}>
            {sending ? <ActivityIndicator color="#fff" /> : null}
            <T style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>{wo ? "Yónne" : "Envoyer à mon agent"}</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 58 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { flexGrow: 1, flexBasis: "45%", minHeight: 112, borderRadius: 24, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 8, padding: 10, ...shadow.card },
  tileOn: { backgroundColor: colors.forest },
  tIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  voice: { alignItems: "center", gap: 10, borderRadius: 26, backgroundColor: colors.canvas, padding: 18, ...shadow.card },
  bigMic: { width: 108, height: 108, borderRadius: 54, backgroundColor: colors.gold, borderWidth: 8, borderColor: "#FCEFC7", alignItems: "center", justifyContent: "center" },
  trash: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center" },
  write: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10 },
  input: { alignSelf: "stretch", minHeight: 96, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 14, fontSize: 16, color: colors.ink, textAlignVertical: "top" },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  cta: { height: 64, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  done: { flex: 1, backgroundColor: colors.forest, alignItems: "center" },
  doneIcon: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginBottom: 8 },
});
