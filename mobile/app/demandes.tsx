import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ClipboardCheck, Mic, Phone } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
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
import { formColumn, NAV_CLEARANCE } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type HelpRequest, telLink } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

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
      <GreenBand bottom={24}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle
            title="Demandes d'aide"
            subtitle={openCount ? `${openCount} à traiter` : "Messages des producteurs"}
            onBack={router.canGoBack() ? () => router.back() : undefined}
          />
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
                <T style={{ fontSize: 14, fontWeight: "600", color: tab === key ? colors.forest : "#fff" }} numberOfLines={1}>{label}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 12 }]}>
        {offline ? <Alert tone="warning">Sans réseau : dernière liste gardée sur le téléphone.</Alert> : null}
        {tab === "confirm" ? <DeclarationsPanel workspace={workspace} onCount={setToConfirm} onExpired={expire} /> : null}
        {tab !== "confirm" && rows === null ? <ActivityIndicator color={colors.forest} /> : null}
        {tab !== "confirm" && rows && !shown.length ? (
          <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}>
            <Image source={require("../assets/brand/fary.png")} style={{ width: 84, height: 84 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
            <T style={{ fontSize: 17, fontWeight: "600", textAlign: "center" }}>
              {tab === "open" ? "Aucune demande en attente" : "Aucune demande traitée pour l'instant"}
            </T>
            <T style={{ color: colors.muted, textAlign: "center" }}>
              {tab === "open" ? "Les producteurs vous écrivent ou vous laissent un vocal depuis leur application." : "Les demandes auxquelles vous répondez s'affichent ici."}
            </T>
          </Panel>
        ) : null}
        {(tab === "confirm" ? [] : shown).map((r) => {
          const [first = "", ...rest] = r.producer.name.split(" ");
          return (
            <View key={r.id} style={styles.card}>
              <Pressable onPress={() => openConv(r.id)} accessibilityRole="button" style={styles.head}>
                <Initials text={initialsOf(first, rest.join(" "))} seed={r.producer.id} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 17, fontWeight: "600" }} numberOfLines={1}>
                    {r.producer.name}
                  </T>
                  <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={1}>
                    {[r.parcel?.local_name || r.parcel?.agroid, ago(r.created_at)].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <Pill label={r.topic_label.split(/[ ,]/)[0] ?? r.topic_label} tone={TOPIC_TONES[r.topic] ?? "neutral"} />
              </Pressable>
              {r.message ? (
                <View style={styles.quote}>
                  <T style={{ fontSize: 15, lineHeight: 21 }} numberOfLines={4}>
                    {r.message}
                  </T>
                </View>
              ) : null}
              {r.has_audio ? (
                <VoiceBubble path={`/api/v1/help-requests/${r.id}/audio/`} workspace={workspace} seconds={r.audio_seconds} tint={TONE_COLORS[r.topic] ?? colors.danger} onExpired={expire} />
              ) : null}
              {r.summary ? (
                <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={2}>
                  {r.summary}
                </T>
              ) : null}
              {r.status !== "open" ? (
                <T style={{ fontSize: 14, fontWeight: "500", color: colors.success }} numberOfLines={2}>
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
      <T style={{ fontSize: 15, fontWeight: "600", color: primary ? "#fff" : colors.forest }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: 6, marginTop: 16, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 999, padding: 4 },
  tab: { flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.canvas, borderRadius: 24, padding: 16, gap: 12, ...shadow.card },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  quote: { backgroundColor: colors.surface, borderRadius: 16, borderTopLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.brand50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
