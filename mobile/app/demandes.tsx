import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ClipboardCheck, Mic, Phone } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Initials, Panel, Pill, type Tone } from "@/components/agent-ui";
import { setHelpCount } from "@/components/bottom-nav";
import { DeclarationsPanel } from "@/components/declarations-panel";
import { Alert, T, initialsOf } from "@/components/ui";
import { VoiceBubble } from "@/components/voice-bubble";
import { SessionExpiredError } from "@/lib/api";
import { markSeen } from "@/lib/badges";
import { api } from "@/lib/client";
import { ago } from "@/lib/format";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type HelpRequest, telLink } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { colors, radius, shadow } from "@/theme";

/** Couleur de chaque sujet de demande. */
const TOPIC_TONES: Record<string, Tone> = { plant: "danger", water: "info", inputs: "warning", harvest: "success", other: "neutral" };

/**
 * Messages des producteurs (lot 19D, maquette « Messages ») : à traiter ou traités, écoute du
 * vocal, et un toucher pour appeler, répondre (écrit ou vocal) ou prévoir une visite.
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

  const shown = (rows ?? []).filter((r) => (tab === "open" ? r.status === "open" : r.status !== "open"));
  const openConv = (id: string) => router.push({ pathname: "/conversation/[id]", params: { id } });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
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
      <GreenBand bottom={20}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle title="Messages" subtitle="Demandes d'aide des producteurs" />
          <View style={styles.tabs} accessibilityRole="tablist">
            {(
              [
                ["open", `À traiter · ${openCount}`],
                ["confirm", toConfirm ? `À confirmer · ${toConfirm}` : "À confirmer"],
                ["handled", "Traités"],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === key }}
                style={[styles.tab, tab === key && { backgroundColor: colors.canvas }]}
              >
                <T style={{ fontSize: 14, fontWeight: "700", color: tab === key ? colors.forest : "#fff" }} numberOfLines={1}>{label}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 16, paddingTop: 14, gap: 10 }]}>
        {offline ? <Alert tone="warning">Sans réseau : dernière liste gardée sur le téléphone.</Alert> : null}
        {tab === "confirm" ? <DeclarationsPanel workspace={workspace} onCount={setToConfirm} onExpired={expire} /> : null}
        {tab !== "confirm" && rows === null ? <ActivityIndicator color={colors.forest} /> : null}
        {tab !== "confirm" && rows && !shown.length ? (
          <Panel>
            <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center" }}>
              {tab === "open" ? "Aucune demande en attente." : "Aucune demande traitée pour l'instant."}
            </T>
          </Panel>
        ) : null}
        {(tab === "confirm" ? [] : shown).map((r) => {
          const [first = "", ...rest] = r.producer.name.split(" ");
          return (
            <View key={r.id} style={styles.card}>
              <Pressable onPress={() => openConv(r.id)} accessibilityRole="button" style={styles.head}>
                <Initials text={initialsOf(first, rest.join(" "))} seed={r.producer.id} size={42} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
                    {r.producer.name}
                  </T>
                  <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                    {[r.parcel?.local_name || r.parcel?.agroid, ago(r.created_at)].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <Pill label={r.topic_label.split(/[ ,]/)[0] ?? r.topic_label} tone={TOPIC_TONES[r.topic] ?? "neutral"} />
              </Pressable>
              {r.message ? (
                <T style={{ fontSize: 15, fontWeight: "700" }} numberOfLines={3}>
                  « {r.message} »
                </T>
              ) : null}
              {r.has_audio ? (
                <VoiceBubble path={`/api/v1/help-requests/${r.id}/audio/`} workspace={workspace} seconds={r.audio_seconds} tint={TONE_COLORS[r.topic] ?? colors.danger} onExpired={expire} />
              ) : null}
              {r.summary ? (
                <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={2}>
                  {r.summary}
                </T>
              ) : null}
              {r.status !== "open" ? (
                <T style={{ fontSize: 13, fontWeight: "700", color: colors.success }} numberOfLines={2}>
                  {r.has_reply_audio ? "Réponse vocale envoyée" : r.reply ? `Réponse : ${r.reply}` : "Traitée sans réponse écrite"}
                  {r.handled_by ? ` · ${r.handled_by}` : ""}
                </T>
              ) : null}
              <View style={styles.actions}>
                {r.producer.phone ? (
                  <Action Icon={Phone} label="Appeler" onPress={() => void Linking.openURL(telLink(r.producer.phone))} />
                ) : null}
                <Action Icon={Mic} label={r.status === "open" ? "Répondre" : "Voir"} primary={r.status === "open"} onPress={() => openConv(r.id)} />
                {r.parcel ? (
                  <Action
                    Icon={ClipboardCheck}
                    label="Visite"
                    onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: r.parcel?.id ?? "" } })}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const TONE_COLORS: Record<string, string> = { plant: colors.danger, water: colors.info, inputs: colors.warning, harvest: colors.leaf };

function Action({ Icon, label, onPress, primary }: { Icon: typeof Phone; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, primary && { backgroundColor: colors.forest }, pressed && { opacity: 0.85 }]}
    >
      <Icon size={18} color={primary ? "#fff" : colors.forest} strokeWidth={2} />
      <T style={{ fontSize: 14, fontWeight: "700", color: primary ? "#fff" : colors.forest }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: 6, marginTop: 16, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 999, padding: 4 },
  tab: { flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.canvas, borderRadius: radius.xl, padding: 14, gap: 10, ...shadow.card },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, height: 46, borderRadius: 16, backgroundColor: colors.brand50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
