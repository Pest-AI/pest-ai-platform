import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ChevronLeft, CircleHelp, Mic, Phone } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Initials, RoundButton } from "@/components/agent-ui";
import { TOPIC_ICONS } from "@/components/topic-icons";
import { T, initialsOf } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { markSeen } from "@/lib/badges";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type ContactOrg, type HelpRequest, type Lang, telLink, topicLabel, whatsappLink } from "@/lib/producer";
import { producerLang } from "@/lib/producer-lang";
import { type DiagLite, type Thread, buildThreads, loadSeen } from "@/lib/producer-messages";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

type Paginated<T> = { results: T[] };

/**
 * Messages du producteur (lot 20D) : son agent à appeler ou à écrire sur WhatsApp, le gros bouton
 * « Demander de l'aide », puis toutes ses conversations (demandes d'aide et photos envoyées à
 * l'agronome), la plus récente en haut, avec un point sur les réponses pas encore lues.
 */
export default function MessagesScreen() {
  const { status, workspace, me, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("fr");
  const [orgs, setOrgs] = useState<ContactOrg[]>([]);
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    if (!workspace) return;
    const l = await producerLang(me?.preferred_language);
    setLang(l);
    try {
      const [c, h, d, seen] = await Promise.all([
        cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace }).catch(() => null),
        cachedGet<HelpRequest[]>(api, "/api/v1/me/help/", { workspace }),
        cachedGet<Paginated<DiagLite>>(api, "/api/v1/diagnostics/", { workspace }).catch(() => null),
        loadSeen(),
      ]);
      setOrgs(c?.data ?? []);
      setOffline(h.offline);
      setThreads(buildThreads(h.data, d?.data.results ?? [], (code) => topicLabel(code, l), seen));
      if (!h.offline) void markSeen(api, "aide");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setThreads([]);
      setOffline(true);
    }
  }, [workspace, me?.preferred_language, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const agent = orgs.flatMap((o) => o.agents.map((a) => ({ ...a, org: o.name })))[0];
  const wo = lang === "wo";

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
          <View style={[formColumn, { gap: 18 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={{ flex: 1, color: "#fff", fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
                Messages
              </T>
            </View>
            {agent ? (
              <View style={styles.agent}>
                <Initials text={initialsOf(agent.name.split(" ")[0] ?? "", agent.name.split(" ").slice(-1)[0] ?? "")} seed={agent.phone} size={52} gold />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ color: "#fff", fontSize: 17, fontWeight: "700" }} numberOfLines={1}>
                    {agent.name}
                  </T>
                  <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
                    {wo ? "Sa ajaa" : "Votre agent"} · {agent.org}
                  </T>
                </View>
                <Pressable onPress={() => void Linking.openURL(whatsappLink(agent.phone))} accessibilityRole="button" accessibilityLabel={`Écrire à ${agent.name} sur WhatsApp`} style={styles.round}>
                  <WhatsAppMark />
                </Pressable>
                <Pressable onPress={() => void Linking.openURL(telLink(agent.phone))} accessibilityRole="button" accessibilityLabel={`Appeler ${agent.name}`} style={[styles.round, { backgroundColor: colors.gold }]}>
                  <Phone size={22} color={colors.night} />
                </Pressable>
              </View>
            ) : (
              <T style={{ color: colors.onForestMuted, fontWeight: "700" }}>{wo ? "Amul ajaa ba tey." : "Pas encore d'agent affecté à votre coopérative."}</T>
            )}
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -34, gap: 12 }]}>
          <Pressable onPress={() => router.push("/demande-aide")} accessibilityRole="button" style={({ pressed }) => [styles.ask, pressed && { opacity: 0.9 }]}>
            <View style={styles.mic}>
              <Mic size={26} color={colors.night} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 19, fontWeight: "700", color: colors.night }}>{wo ? "Laaj ndimbal" : "Demander de l'aide"}</T>
              <T style={{ fontSize: 13, fontWeight: "700", color: colors.night, opacity: 0.75 }}>Parlez ou écrivez à votre agent</T>
            </View>
          </Pressable>

          {offline ? <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }}>Sans réseau : derniers messages gardés sur le téléphone.</T> : null}

          {threads === null ? (
            <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />
          ) : threads.length ? (
            threads.map((t) => {
              const Icon = TOPIC_ICONS[t.topic] ?? CircleHelp;
              return (
                <Pressable key={t.key} onPress={() => router.push(t.href as never)} accessibilityRole="button" accessibilityLabel={`${t.title}. ${t.preview}${t.unread ? ". Nouveau" : ""}`} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
                  <View style={[styles.icon, t.answered ? null : { backgroundColor: "#FCEFC7" }]}>
                    <Icon size={24} color={t.answered ? colors.forest : colors.warning} strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T style={{ flex: 1, fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
                        {t.title}
                      </T>
                      <T style={{ fontSize: 12, fontWeight: "700", color: t.unread ? colors.forest : colors.muted }}>{ago(t.at)}</T>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T style={{ flex: 1, fontSize: 14, lineHeight: 19, maxHeight: 38, overflow: "hidden", color: t.unread ? colors.ink : colors.muted, fontWeight: t.unread ? "700" : "400" }} numberOfLines={2}>
                        {t.preview}
                      </T>
                      {t.unread ? <View style={styles.dot} /> : null}
                    </View>
                  </View>
                </Pressable>
              );
            })
          ) : (
            <View style={[styles.row, { justifyContent: "center", minHeight: 96 }]}>
              <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center" }}>Pas encore de message. Une question ? Demandez de l'aide.</T>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Petit logo vert « discussion » (pas la marque WhatsApp : une bulle). */
function WhatsAppMark() {
  return (
    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2.4, borderColor: "#25D366", alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#25D366" }} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 60 },
  agent: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.1)", padding: 12 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  ask: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 84, borderRadius: 26, backgroundColor: colors.gold, paddingHorizontal: 16, ...shadow.card },
  mic: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.55)", alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 84, borderRadius: 24, backgroundColor: colors.canvas, padding: 12, ...shadow.card },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.gold },
});
