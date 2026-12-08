import { Redirect, useFocusEffect, useRouter } from "expo-router";
import {
  ArrowLeft,
  MessageCircle,
  Mic,
  Phone,
  Square,
  Trash2,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, Button, Card, Input, StatusPill, T } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { markSeen } from "@/lib/badges";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import {
  type ContactOrg,
  HELP_TOPICS,
  type HelpRequest,
  type Lang,
  UI,
  telLink,
  topicLabel,
  whatsappLink,
} from "@/lib/producer";
import { useSession } from "@/lib/session";
import { store } from "@/lib/storage";
import {
  MAX_SECONDS,
  type Recorder,
  type Recording,
  canRecord,
  clock,
  startRecording,
  toBase64,
} from "@/lib/voice-recorder";
import { colors, radius } from "@/theme";

/**
 * Aide du producteur (lot 7) : appeler ou écrire à son agent terrain, envoyer une demande
 * d'aide (même sans réseau : partie au retour de la connexion), lire les réponses.
 */
export default function HelpScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("fr");
  const [orgs, setOrgs] = useState<ContactOrg[]>([]);
  const [mine, setMine] = useState<HelpRequest[]>([]);
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = UI[lang];
  const [recording, setRecording] = useState<Recording | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const voice = canRecord();

  useEffect(() => () => recorder.current?.cancel(), []);

  const record = async () => {
    setError(null);
    setNotice(null);
    try {
      setElapsed(0);
      recorder.current = await startRecording(setElapsed, (r) => {
        recorder.current = null;
        setElapsed(null);
        setRecording(r);
      });
    } catch {
      setElapsed(null);
      setError(
        lang === "wo"
          ? "Mikoro bi du dox. Bindal sa laaj."
          : "Micro indisponible : autorisez-le ou écrivez votre message.",
      );
    }
  };

  const dropRecording = () => {
    if (recording) URL.revokeObjectURL(recording.url);
    setRecording(null);
  };

  useEffect(() => {
    void store
      .get("pestai:producer-lang")
      .then((v) => v === "wo" && setLang("wo"));
  }, []);

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const [c, h] = await Promise.all([
        cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace }),
        cachedGet<HelpRequest[]>(api, "/api/v1/me/help/", { workspace }),
      ]);
      setOrgs(c.data);
      setMine(h.data);
      if (!h.offline) void markSeen(api, "aide");
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const send = async () => {
    if (!topic || elapsed !== null) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const r = await submitOp(api, {
        workspace,
        entity_type: "help_request",
        params: {},
        payload: {
          topic,
          message: message.trim().slice(0, 2000),
          client_created_at: new Date().toISOString(),
          ...(recording
            ? {
                audio: {
                  data: await toBase64(recording.blob),
                  mime: recording.mime,
                  seconds: recording.seconds,
                },
              }
            : {}),
        },
        label: `Demande d'aide${recording ? " vocale" : ""} : ${topicLabel(topic, "fr")}`,
      });
      setTopic("");
      setMessage("");
      dropRecording();
      setNotice(
        r.kind === "applied"
          ? lang === "wo"
            ? "Sa laaj yónnee nañu ko. Sa ajaa dina la woo."
            : "Demande envoyée : votre agent vous rappelle."
          : lang === "wo"
            ? "Sa laaj denc nañu ko : dina dem bu rezo bi délloo."
            : "Demande gardée sur le téléphone : elle partira au retour du réseau.",
      );
      void load();
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else setError(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setSending(false);
    }
  };

  const agents = orgs.flatMap((o) =>
    o.agents.map((a) => ({ ...a, org: o.name })),
  );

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
            router.canGoBack() ? router.back() : router.replace("/accueil")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T
          style={{ flex: 1, fontSize: 20, fontWeight: "700" }}
          accessibilityRole="header"
        >
          {t.help}
        </T>
      </View>

      <T style={styles.section}>{lang === "wo" ? "Sa ajaa" : "Votre agent"}</T>
      {agents.length ? (
        agents.map((a) => (
          <Card key={`${a.org}-${a.phone}`} style={styles.card}>
            <T style={{ fontWeight: "700", fontSize: 16 }}>{a.name}</T>
            <T style={{ color: colors.muted, fontSize: 13 }}>{a.org}</T>
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              <Button
                label={t.call}
                icon={<Phone size={18} color="#fff" />}
                onPress={() => void Linking.openURL(telLink(a.phone))}
              />
              <Button
                variant="secondary"
                label="WhatsApp"
                icon={<MessageCircle size={18} color={colors.forest} />}
                onPress={() => void Linking.openURL(whatsappLink(a.phone))}
              />
            </View>
          </Card>
        ))
      ) : (
        <Card style={styles.card}>
          <T style={{ color: colors.muted }}>
            {lang === "wo"
              ? "Amul ajaa ba tey."
              : "Pas encore d'agent affecté à votre coopérative."}
          </T>
        </Card>
      )}

      <T style={styles.section}>
        {lang === "wo" ? "Laaj ndimbal" : "Demander de l'aide"}
      </T>
      <Card style={styles.card}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {HELP_TOPICS.map((h) => (
            <Pressable
              key={h.code}
              onPress={() => setTopic(h.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: topic === h.code }}
              style={[styles.chip, topic === h.code && styles.chipOn]}
            >
              <T
                style={[styles.chipText, topic === h.code && { color: "#fff" }]}
              >
                {h[lang]}
              </T>
            </Pressable>
          ))}
        </View>
        <Input
          accessibilityLabel={lang === "wo" ? "Sa laaj" : "Votre message"}
          placeholder={
            lang === "wo"
              ? "Waxal sa laaj (bu la neexee)"
              : "Votre message (facultatif)"
          }
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={2000}
        />
        {voice ? (
          elapsed !== null ? (
            <View style={styles.voiceRow}>
              <View style={styles.dot} />
              <T
                style={{ flex: 1, fontWeight: "700" }}
                accessibilityLiveRegion="polite"
              >
                {lang === "wo" ? "Mu ngi denc" : "Enregistrement"}{" "}
                {clock(elapsed)} / {clock(MAX_SECONDS)}
              </T>
              <Button
                variant="secondary"
                label={lang === "wo" ? "Taxawal" : "Arrêter"}
                icon={<Square size={16} color={colors.forest} />}
                onPress={() => recorder.current?.stop()}
              />
            </View>
          ) : recording ? (
            <View style={{ gap: 8 }}>
              <T style={{ fontWeight: "700" }}>
                {lang === "wo" ? "Sa baat" : "Votre message vocal"} ·{" "}
                {clock(recording.seconds)}
              </T>
              {/* Lecture avant envoi : élément audio du navigateur (PWA). */}
              <audio controls src={recording.url} style={{ width: "100%" }} />
              <Button
                variant="secondary"
                label={lang === "wo" ? "Far ko" : "Effacer et recommencer"}
                icon={<Trash2 size={16} color={colors.forest} />}
                onPress={dropRecording}
              />
            </View>
          ) : (
            <Button
              variant="secondary"
              label={
                lang === "wo"
                  ? "Wax sa laaj (baat)"
                  : "Parler à mon agent (message vocal)"
              }
              icon={<Mic size={18} color={colors.forest} />}
              onPress={() => void record()}
            />
          )
        ) : null}
        {notice ? <Alert tone="info">{notice}</Alert> : null}
        {error ? <Alert>{error}</Alert> : null}
        <Button
          label={lang === "wo" ? "Yónne" : "Envoyer à mon agent"}
          onPress={() => void send()}
          disabled={!topic || elapsed !== null}
          loading={sending}
        />
      </Card>

      {mine.length ? (
        <T style={styles.section}>
          {lang === "wo" ? "Samay laaj" : "Mes demandes"}
        </T>
      ) : null}
      {mine.map((h) => (
        <Card key={h.id} style={styles.card}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <T style={{ fontWeight: "700", flex: 1 }}>
              {topicLabel(h.topic, lang)}
            </T>
            <StatusPill
              tone={h.status === "handled" ? "success" : "warning"}
              label={
                h.status === "handled"
                  ? lang === "wo"
                    ? "Tontu nañu"
                    : "Traitée"
                  : lang === "wo"
                    ? "Mu ngi xaar"
                    : "En attente"
              }
            />
          </View>
          {h.message ? (
            <T style={{ color: colors.muted }}>« {h.message} »</T>
          ) : null}
          {h.has_audio ? (
            <T style={{ color: colors.muted }}>
              {lang === "wo"
                ? "Baat bi yónnee nañu ko"
                : "Message vocal envoyé"}
              {h.audio_seconds ? ` · ${clock(h.audio_seconds)}` : ""}
            </T>
          ) : null}
          {h.reply ? (
            <T style={{ fontSize: 15 }}>
              {h.handled_by} : {h.reply}
            </T>
          ) : null}
          {h.has_reply_audio ? (
            <View style={{ gap: 4 }}>
              <T style={{ fontWeight: "700", color: colors.forest }}>
                {lang === "wo" ? "Sa agent bi dafa la yónnee baat" : "Votre agent vous répond"}
              </T>
              <VoiceBubble
                path={`/api/v1/me/help/${h.id}/reply-audio/`}
                workspace={workspace ?? undefined}
                seconds={h.reply_audio_seconds}
                tint={colors.forest}
                onExpired={expire}
              />
            </View>
          ) : null}
        </Card>
      ))}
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
  section: { fontSize: 13, fontWeight: "700", color: colors.muted },
  card: { padding: 16, gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.brand100,
    backgroundColor: colors.canvas,
  },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipText: { fontSize: 14, fontWeight: "700", color: colors.forest },
  voiceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.danger,
  },
});
