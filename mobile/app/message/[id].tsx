import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, CircleHelp, Clock, MessageCircle, Phone, Plus } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { TOPIC_ICONS } from "@/components/topic-icons";
import { Alert, T } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type ContactOrg, type HelpRequest, type Lang, telLink, topicLabel, whatsappLink } from "@/lib/producer";
import { producerLang } from "@/lib/producer-lang";
import { markThreadSeen } from "@/lib/producer-messages";
import { useSession } from "@/lib/session";
import { clock } from "@/lib/voice-recorder";
import { colors, shadow } from "@/theme";

/**
 * Une conversation du producteur avec son agent (lot 20D) : sa demande (texte et message vocal à
 * réécouter), puis la réponse de l'agent (écrite ou vocale, lot 19D). En bas : appeler l'agent,
 * lui écrire sur WhatsApp, ou faire une nouvelle demande.
 */
export default function HelpThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, workspace, me, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("fr");
  const [req, setReq] = useState<HelpRequest | null>(null);
  const [orgs, setOrgs] = useState<ContactOrg[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!workspace || !id) return;
      void producerLang(me?.preferred_language).then(setLang);
      void (async () => {
        try {
          const [h, c] = await Promise.all([
            cachedGet<HelpRequest[]>(api, "/api/v1/me/help/", { workspace }),
            cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace }).catch(() => null),
          ]);
          const found = h.data.find((x) => x.id === id) ?? null;
          setReq(found);
          setOrgs(c?.data ?? []);
          if (!found) setError("Demande introuvable sur ce téléphone.");
          else if (found.status === "handled") void markThreadSeen(`help:${found.id}`, found.handled_at ?? found.created_at);
        } catch (e) {
          if (e instanceof SessionExpiredError) return expire();
          setError(e instanceof NetworkError ? "Pas de réseau, et cette demande n'est pas encore sur le téléphone." : "Demande introuvable.");
        }
      })();
    }, [workspace, id, me?.preferred_language, expire]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/aide"));
  const wo = lang === "wo";
  const org = req ? orgs.find((o) => o.name === req.organization) : undefined;
  const agent = (org ?? orgs[0])?.agents[0];
  const Icon = req ? (TOPIC_ICONS[req.topic] ?? CircleHelp) : CircleHelp;
  const handled = req?.status === "handled";

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
        <View style={[formColumn, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
          <RoundButton Icon={ChevronLeft} label="Retour" onPress={back} />
          <View style={styles.topic}>
            <Icon size={22} color={colors.gold} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ color: "#fff", fontSize: 19, fontWeight: "700" }} numberOfLines={1} accessibilityRole="header">
              {req ? topicLabel(req.topic, lang) : "Message"}
            </T>
            {req ? (
              <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
                {req.organization}
              </T>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={[formColumn, { padding: 18, gap: 12 }]}>
        {error ? <Alert>{error}</Alert> : null}
        {!req && !error ? <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} /> : null}
        {req ? (
          <>
            <T style={styles.when}>{ago(req.created_at)}</T>
            <View style={[styles.bubble, styles.mine]}>
              {req.message ? <T style={{ color: "#fff", fontSize: 16, lineHeight: 22 }}>{req.message}</T> : null}
              {req.has_audio ? (
                <VoiceBubble path={`/api/v1/me/help/${req.id}/audio/`} workspace={workspace} seconds={req.audio_seconds} tint={colors.gold} dark onExpired={expire} />
              ) : null}
              {!req.message && !req.has_audio ? <T style={{ color: "#fff", fontSize: 16 }}>{topicLabel(req.topic, lang)}</T> : null}
            </View>

            {handled ? (
              <>
                <T style={styles.when}>{req.handled_at ? ago(req.handled_at) : ""}</T>
                <View style={[styles.bubble, styles.theirs]}>
                  <T style={{ fontSize: 13, fontWeight: "700", color: colors.forest }}>{req.handled_by || (wo ? "Sa ajaa" : "Votre agent")}</T>
                  {req.reply ? <T style={{ fontSize: 16, lineHeight: 22 }}>{req.reply}</T> : null}
                  {req.has_reply_audio ? (
                    <VoiceBubble path={`/api/v1/me/help/${req.id}/reply-audio/`} workspace={workspace} seconds={req.reply_audio_seconds} tint={colors.forest} onExpired={expire} />
                  ) : null}
                  {!req.reply && !req.has_reply_audio ? <T style={{ fontSize: 16, color: colors.muted }}>Votre demande a été traitée.</T> : null}
                </View>
              </>
            ) : (
              <View style={styles.wait} accessibilityLiveRegion="polite">
                <Clock size={20} color={colors.warning} />
                <T style={{ flex: 1, fontWeight: "700", color: colors.warning }}>
                  {wo ? "Mu ngi xaar" : "En attente : votre agent a été prévenu"}
                  {req.has_audio && req.audio_seconds ? ` · ${clock(req.audio_seconds)}` : ""}
                </T>
              </View>
            )}
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
          {agent ? (
            <>
              <Pressable onPress={() => void Linking.openURL(telLink(agent.phone))} accessibilityRole="button" accessibilityLabel={`Appeler ${agent.name}`} style={styles.side}>
                <Phone size={24} color={colors.forest} />
              </Pressable>
              <Pressable onPress={() => void Linking.openURL(whatsappLink(agent.phone))} accessibilityRole="button" accessibilityLabel={`Écrire à ${agent.name} sur WhatsApp`} style={styles.side}>
                <MessageCircle size={24} color="#1FA855" />
              </Pressable>
            </>
          ) : null}
          <Pressable onPress={() => router.push(req ? `/demande-aide?sujet=${req.topic}` : "/demande-aide")} accessibilityRole="button" style={styles.cta}>
            <Plus size={22} color="#fff" />
            <T style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>Nouvelle demande</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, paddingHorizontal: 20, paddingBottom: 20 },
  topic: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  when: { alignSelf: "center", fontSize: 12, fontWeight: "700", color: colors.muted },
  bubble: { maxWidth: "86%", borderRadius: 22, padding: 14, gap: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.forest, borderBottomRightRadius: 6 },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.canvas, borderBottomLeftRadius: 6, ...shadow.card },
  wait: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, backgroundColor: colors.warningBg, padding: 14 },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  side: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  cta: { flex: 1, height: 64, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
