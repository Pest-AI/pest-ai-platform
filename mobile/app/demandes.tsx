import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, MessageCircle, Mic, Phone, Sparkles } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Panel } from "@/components/agent-ui";
import { setHelpCount } from "@/components/bottom-nav";
import { DeclarationsPanel } from "@/components/declarations-panel";
import { FieldArt, TopicArt } from "@/components/home-art";
import { Alert, T } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { SessionExpiredError } from "@/lib/api";
import { markSeen } from "@/lib/badges";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { groupRequests, hoursWaiting, oldestLine, TOPIC_SHORT, topicCounts, WAIT_LIMIT_H } from "@/lib/help-list";
import { formColumn, NAV_CLEARANCE } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type HelpRequest, telLink } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

/**
 * Messages des producteurs (lot 19D ; présentation 2027) : résumé et sujets dans la carte verte
 * (un sujet filtre la liste), les demandes qui attendent depuis plus d'un jour d'abord, puis les
 * dernières 24 heures. Chaque carte : le sujet dessiné, le temps d'attente, le message ou le
 * vocal, le résumé, puis « Répondre » et deux boutons ronds (appeler, prévoir une visite).
 */
export default function HelpRequestsScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"open" | "confirm" | "handled">("open");
  const [toConfirm, setToConfirm] = useState<number | null>(null);
  const [rows, setRows] = useState<HelpRequest[] | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<HelpRequest[]>(api, "/api/v1/help-requests/", { workspace });
      const open = r.data.filter((x) => x.status === "open");
      setRows(r.data);
      setOpenCount(open.length);
      setHelpCount(open.length);
      setOffline(r.offline);
      if (!r.offline) void markSeen(api, "demandes");
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else setRows([]);
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const topics = topicCounts((rows ?? []).filter((r) => r.status === "open"));
  const listed = tab === "confirm" ? [] : (rows ?? []).filter((r) => !topic || r.topic === topic || (topic === "other" && !TOPIC_SHORT[r.topic]));
  const groups = tab === "confirm" ? [] : groupRequests(listed, tab === "open" ? "open" : "handled");
  const openConv = (id: string) => router.push({ pathname: "/conversation/[id]", params: { id } });

  const card = (r: HelpRequest) => {
    const waited = hoursWaiting(r);
    const late = r.status === "open" && waited >= WAIT_LIMIT_H;
    const bg = TOPIC_BG[r.topic] ?? colors.surface;
    return (
      <View key={r.id} style={[styles.card, r.status !== "open" && styles.cardDone]}>
        <Pressable onPress={() => openConv(r.id)} accessibilityRole="button" accessibilityLabel={`${r.producer.name}, ${r.topic_label}, il y a ${ago(r.created_at)}`} style={styles.head}>
          <View style={[styles.topicTile, { backgroundColor: bg }]}>
            <TopicArt topic={r.topic} size={34} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <T style={styles.name} numberOfLines={1}>
              {r.producer.name}
            </T>
            <T style={styles.meta} numberOfLines={1}>
              {[TOPIC_SHORT[r.topic] ?? r.topic_label, r.parcel?.local_name || r.parcel?.agroid].filter(Boolean).join(" · ")}
            </T>
          </View>
          <View style={[styles.when, late && { backgroundColor: colors.warningBg }]}>
            <Clock size={13} color={late ? colors.warning : colors.muted} strokeWidth={2.2} />
            <T style={{ fontSize: 12.5, fontWeight: "500", color: late ? colors.warning : colors.muted }}>{ago(r.created_at)}</T>
          </View>
        </Pressable>
        {r.message ? (
          <View style={styles.quote}>
            <T style={{ fontSize: 15, lineHeight: 21 }} numberOfLines={4}>
              {r.message}
            </T>
          </View>
        ) : null}
        {r.has_audio ? (
          <VoiceBubble path={`/api/v1/help-requests/${r.id}/audio/`} workspace={workspace} seconds={r.audio_seconds} tint={TONE_COLORS[r.topic] ?? colors.forest} onExpired={expire} />
        ) : null}
        {r.summary ? (
          <View style={styles.summary}>
            <Sparkles size={14} color={colors.forest} strokeWidth={2.2} />
            <T style={{ flex: 1, fontSize: 13.5, color: colors.ink }} numberOfLines={2}>
              {r.summary}
            </T>
          </View>
        ) : null}
        {r.status !== "open" ? (
          <View style={styles.replied}>
            <CheckCircle2 size={16} color={colors.success} strokeWidth={2.2} />
            <T style={{ flex: 1, fontSize: 13.5, fontWeight: "500", color: colors.success }} numberOfLines={2}>
              {r.has_reply_audio ? "Réponse vocale envoyée" : r.reply ? r.reply : "Traitée sans réponse écrite"}
              {r.handled_by ? ` · ${r.handled_by}` : ""}
            </T>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Pressable
            onPress={() => openConv(r.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.reply, r.status !== "open" && { backgroundColor: colors.brand50 }, pressed && { opacity: 0.88 }]}
          >
            {r.status === "open" ? <Mic size={18} color="#fff" strokeWidth={2} /> : <MessageCircle size={18} color={colors.forest} strokeWidth={2} />}
            <T style={{ fontSize: 15, fontWeight: "600", color: r.status === "open" ? "#fff" : colors.forest }}>{r.status === "open" ? "Répondre" : "Voir l'échange"}</T>
          </Pressable>
          {r.producer.phone ? (
            <RoundAction Icon={Phone} label={`Appeler ${r.producer.name}`} onPress={() => void Linking.openURL(telLink(r.producer.phone))} />
          ) : null}
          {r.parcel ? (
            <RoundAction
              Icon={ClipboardCheck}
              label="Prévoir une visite"
              onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: r.parcel?.id ?? "" } })}
            />
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.forest}
        />
      }
    >
      <GreenBand>
        <BandTitle title="Demandes d'aide" subtitle="Messages des producteurs" onBack={router.canGoBack() ? () => router.back() : undefined} />
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={styles.heroIcon}>
              <FieldArt kind="call" size={40} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ color: "#fff", fontSize: 22, fontWeight: "600" }}>{openCount ? `${openCount} à traiter` : "Tout est traité"}</T>
              <T style={{ color: colors.onForestMuted, fontSize: 14 }}>{rows ? oldestLine(rows) || "Aucune demande en attente" : "…"}</T>
            </View>
          </View>
          {topics.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label={`Toutes · ${openCount}`} on={!topic} onPress={() => setTopic(null)} />
              {topics.map((t) => (
                <Chip key={t.topic} label={`${TOPIC_SHORT[t.topic]} · ${t.count}`} on={topic === t.topic} onPress={() => setTopic(topic === t.topic ? null : t.topic)} />
              ))}
            </ScrollView>
          ) : null}
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 18, paddingTop: 14, gap: 12 }]}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {(
            [
              ["open", openCount ? `À traiter · ${openCount}` : "À traiter"],
              ["confirm", toConfirm ? `À confirmer · ${toConfirm}` : "À confirmer"],
              ["handled", "Traitées"],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              style={[styles.tab, tab === key && { backgroundColor: colors.forest }]}
            >
              <T style={{ fontSize: 14, fontWeight: "500", color: tab === key ? "#fff" : colors.muted }} numberOfLines={1}>
                {label}
              </T>
            </Pressable>
          ))}
        </View>
        {offline ? <Alert tone="warning">Sans réseau : dernière liste gardée sur le téléphone.</Alert> : null}
        {tab === "confirm" ? <DeclarationsPanel workspace={workspace} onCount={setToConfirm} onExpired={expire} /> : null}
        {tab !== "confirm" && rows === null ? <ActivityIndicator color={colors.forest} /> : null}
        {tab !== "confirm" && rows && !groups.length ? (
          <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}>
            <Image source={require("../assets/brand/fary.png")} style={{ width: 84, height: 84 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
            <T style={{ fontSize: 17, fontWeight: "500", textAlign: "center" }}>
              {tab === "open" ? "Aucune demande en attente" : "Aucune demande traitée pour l'instant"}
            </T>
            <T style={{ color: colors.muted, textAlign: "center" }}>
              {tab === "open" ? "Les producteurs vous écrivent ou vous laissent un vocal depuis leur application." : "Les demandes auxquelles vous répondez s'affichent ici."}
            </T>
          </Panel>
        ) : null}
        {groups.map((g) => (
          <View key={g.key} style={{ gap: 10 }}>
            <View style={styles.groupHead}>
              {g.late ? <AlertTriangle size={16} color={colors.warning} strokeWidth={2.2} /> : null}
              <T style={[styles.groupTitle, g.late && { color: colors.warning }]}>{g.title}</T>
              <T style={{ color: colors.muted, fontSize: 14 }}>· {g.rows.length}</T>
            </View>
            {g.rows.map(card)}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const TONE_COLORS: Record<string, string> = { plant: colors.danger, water: colors.info, inputs: colors.warning, harvest: colors.leaf };
const TOPIC_BG: Record<string, string> = { plant: colors.dangerBg, water: colors.infoBg, inputs: colors.warningBg, harvest: colors.brand50, other: colors.surface };

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && { backgroundColor: colors.gold }]}
    >
      <T style={{ fontSize: 13.5, fontWeight: "500", color: on ? colors.night : "#fff" }}>{label}</T>
    </Pressable>
  );
}

function RoundAction({ Icon, label, onPress }: { Icon: typeof Phone; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
      <Icon size={20} color={colors.forest} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heroIcon: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)", justifyContent: "center" },
  tabs: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: 999, padding: 4, ...shadow.card },
  tab: { flex: 1, height: 42, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, paddingHorizontal: 4 },
  groupTitle: { fontSize: 16, fontWeight: "500", color: colors.night },
  card: { backgroundColor: colors.canvas, borderRadius: 24, padding: 14, gap: 12, ...shadow.card },
  cardDone: { backgroundColor: "#F7F8F7", shadowOpacity: 0, elevation: 0 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  topicTile: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16.5, fontWeight: "500", color: colors.night },
  meta: { fontSize: 13.5, color: colors.muted },
  when: { flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.surface },
  quote: { backgroundColor: colors.surface, borderRadius: 16, borderTopLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  summary: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: colors.brand50, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9 },
  replied: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  reply: { flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
});
