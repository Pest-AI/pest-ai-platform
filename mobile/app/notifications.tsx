import { Redirect, useFocusEffect, useRouter } from "expo-router";
import {
  Bell,
  Bug,
  CalendarClock,
  CheckCheck,
  CloudRain,
  Inbox,
  ListChecks,
  Megaphone,
  ShieldCheck,
  Sprout,
  UserPlus,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Panel, RoundButton, type Tone } from "@/components/agent-ui";
import { Alert, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

type Note = components["schemas"]["Notification"];

const KIND: Record<string, { Icon: typeof Bell; tone: Tone; route: string }> = {
  diagnostic_new: { Icon: Bug, tone: "warning", route: "/diagnostic" },
  diagnostic_urgent: { Icon: Bug, tone: "danger", route: "/diagnostic" },
  diagnostic_waiting: { Icon: Bug, tone: "warning", route: "/diagnostic" },
  diagnostic_answered: { Icon: ShieldCheck, tone: "success", route: "/diagnostic" },
  followup_due: { Icon: ListChecks, tone: "warning", route: "/itineraire" },
  cycle_delay: { Icon: ListChecks, tone: "orange", route: "/itineraire" },
  help_request: { Icon: Inbox, tone: "warning", route: "/demandes" },
  help_reply: { Icon: Inbox, tone: "success", route: "/aide" },
  producer_new: { Icon: UserPlus, tone: "info", route: "/producteurs" },
  weather_alert: { Icon: CloudRain, tone: "info", route: "/accueil" },
  crop_alert: { Icon: Sprout, tone: "danger", route: "/priorites" },
  zone_alert: { Icon: Megaphone, tone: "danger", route: "/priorites" },
  agenda_reminder: { Icon: CalendarClock, tone: "info", route: "/agenda" },
  declaration_new: { Icon: ListChecks, tone: "warning", route: "/demandes" },
  declaration_done: { Icon: ShieldCheck, tone: "success", route: "/recolte" },
  // Lot 25D : conseil écrit par l'agronome référent de la coopérative.
  advice: { Icon: Megaphone, tone: "info", route: "/conseils" },
};

/** Écran de l'app pour une notification : d'après son type (les liens du serveur visent le Web OS). */
export function routeOf(n: Pick<Note, "kind" | "link">): string {
  return KIND[n.kind]?.route ?? "/accueil";
}

const DAY = (s: string) => {
  const d = new Date(s);
  const today = new Date();
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === y.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};

/** Notifications de l'agent (lot 19E, maquette « Notifications ») : un toucher ouvre le bon écran. */
export default function NotificationsScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Note[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await cachedGet<Note[] | { results: Note[] }>(api, "/api/v1/notifications/", { workspace: workspace ?? undefined });
      setRows(Array.isArray(r.data) ? r.data : r.data.results);
      setOffline(r.offline);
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

  const open = (n: Note) => {
    if (!n.read_at) void api.request(`/api/v1/notifications/${n.id}/read/`, { method: "POST" }).catch(() => undefined);
    router.push(routeOf(n) as never);
  };
  const readAll = async () => {
    await api.request("/api/v1/notifications/read-all/", { method: "POST" }).catch(() => undefined);
    await load();
  };

  const unreadCount = (rows ?? []).filter((n) => !n.read_at).length;
  const groups: [string, Note[]][] = [];
  (rows ?? []).forEach((n) => {
    const g = DAY(n.created_at);
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(n);
    else groups.push([g, [n]]);
  });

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
      <GreenBand bottom={28}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle
            title="Notifications"
            subtitle={unreadCount ? `${unreadCount} nouvelle${unreadCount > 1 ? "s" : ""}` : "Tout est lu"}
            onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
            right={unreadCount ? <RoundButton Icon={CheckCheck} label="Tout marquer comme lu" onPress={() => void readAll()} /> : undefined}
          />
        </View>
      </GreenBand>
      <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 10 }]}>
        {offline ? <Alert tone="warning">Sans réseau : dernières notifications gardées.</Alert> : null}
        {rows === null ? <ActivityIndicator color={colors.forest} /> : null}
        {rows && rows.length === 0 ? (
          <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}>
            <Image source={require("../assets/brand/fary.png")} style={{ width: 84, height: 84 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
            <T style={{ fontSize: 17, fontWeight: "600" }}>Aucune notification</T>
            <T style={{ color: colors.muted, textAlign: "center" }}>Les diagnostics, alertes et messages arriveront ici.</T>
          </Panel>
        ) : null}
        {groups.map(([g, items]) => (
          <View key={g} style={{ gap: 8 }}>
            <T style={styles.group}>{g}</T>
            {items.map((n) => {
              const k = KIND[n.kind] ?? { Icon: Bell, tone: "neutral" as Tone, route: "/accueil" };
              return (
                <Pressable
                  key={n.id}
                  onPress={() => open(n)}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.read_at ? "" : "Nouveau : "}${n.title}`}
                  style={({ pressed }) => [styles.row, !n.read_at && styles.rowNew, pressed && { opacity: 0.85 }]}
                >
                  <IconBox Icon={k.Icon} tone={n.urgent ? "danger" : k.tone} size={48} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={{ fontSize: 16, fontWeight: n.read_at ? "500" : "600" }} numberOfLines={2}>
                      {n.title}
                    </T>
                    {n.body ? (
                      <T style={{ fontSize: 14, color: colors.muted, lineHeight: 19 }} numberOfLines={2}>
                        {n.body}
                      </T>
                    ) : null}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <T style={{ fontSize: 13, color: colors.muted }}>
                      {new Date(n.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </T>
                    {!n.read_at ? <View style={styles.unread} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  group: { fontSize: 15, fontWeight: "500", color: colors.muted, marginTop: 8, textTransform: "capitalize" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 76, borderRadius: 22, backgroundColor: colors.canvas, paddingHorizontal: 14, paddingVertical: 12, ...shadow.card },
  rowNew: { backgroundColor: "#F4FAF6", borderWidth: 1.5, borderColor: colors.brand100 },
  unread: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.forest },
});
