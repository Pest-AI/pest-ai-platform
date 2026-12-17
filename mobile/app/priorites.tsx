import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Bug, CalendarDays, CalendarPlus, Check, Footprints, Inbox, ListChecks, Navigation, Plus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Panel, RoundButton, type Tone } from "@/components/agent-ui";
import { Alert, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { distanceM, formatDistance } from "@/lib/geo";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { usePosition } from "@/lib/position";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { store } from "@/lib/storage";
import { orderStops, tourLength, tourUrl } from "@/lib/tour";
import { colors, radius, shadow } from "@/theme";

type Priority = components["schemas"]["Priority"];

const LEVEL: Record<string, { tone: Tone; color: string }> = {
  critical: { tone: "danger", color: colors.danger },
  high: { tone: "orange", color: colors.orange },
  medium: { tone: "warning", color: colors.warning },
};
const KIND_ICON = { diagnostic: Bug, help: Inbox, itinerary: ListChecks, parcel: Footprints } as const;

/** Écran à ouvrir pour une priorité. */
export function targetPath(p: Priority): string {
  const t = p.target;
  if (t.screen === "diagnostic") return `/diagnostic/${t.id}`;
  if (t.screen === "conversation") return `/conversation/${t.id}`;
  if (t.screen === "itinerary") return `/itineraire/${t.id}`;
  return `/parcelles/${t.id}`;
}

/**
 * Priorités du jour (lot 19E, maquette « Priorités du jour ») : visites à faire classées par
 * gravité, choix de la tournée, ordre de passage le plus court et itinéraire en un toucher.
 */
export default function PrioritiesScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fix, locate } = usePosition();
  const [rows, setRows] = useState<Priority[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const day = new Date().toISOString().slice(0, 10);
  const key = `pestai:tour:${workspace}:${day}`;

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<Priority[]>(api, "/api/v1/priorities/", { workspace });
      setRows(r.data);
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

  // Tournée du jour, gardée sur le téléphone ; au départ : critiques et élevés.
  useEffect(() => {
    if (!rows || picked !== null) return;
    void store.get(key).then((saved) => {
      const known = new Set(rows.map((r) => r.id));
      const fromStore = saved ? (JSON.parse(saved) as string[]).filter((id) => known.has(id)) : null;
      setPicked(fromStore ?? rows.filter((r) => r.level !== "medium" && r.parcel?.centroid).map((r) => r.id));
    });
  }, [rows, picked, key]);

  const toggle = (id: string) => {
    const next = (picked ?? []).includes(id) ? (picked ?? []).filter((x) => x !== id) : [...(picked ?? []), id];
    setPicked(next);
    void store.set(key, JSON.stringify(next));
  };

  const tour = useMemo(() => {
    const chosen = (rows ?? []).filter((r) => (picked ?? []).includes(r.id));
    const stops = chosen.map((r) => ({ id: r.id, centroid: (r.parcel?.centroid as [number, number] | null) ?? null }));
    const ordered = orderStops(stops, fix?.position ?? null);
    return { count: chosen.length, ordered, meters: tourLength(ordered, fix?.position ?? null) };
  }, [rows, picked, fix]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const counts = { critical: 0, high: 0, medium: 0 } as Record<string, number>;
  (rows ?? []).forEach((r) => (counts[r.level] = (counts[r.level] ?? 0) + 1));
  const url = tourUrl(tour.ordered, fix?.position ?? null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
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
        <GreenBand bottom={22}>
          <View style={[formColumn, { width: "100%" }]}>
            <BandTitle
              title="Priorités du jour"
              subtitle={new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
              onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
              right={<RoundButton Icon={CalendarDays} label="Agenda" onPress={() => router.push("/agenda")} />}
            />
            <View style={styles.counts}>
              {(
                [
                  ["critical", "Critique", "#FFB4A9"],
                  ["high", "Élevé", "#FFD0A8"],
                  ["medium", "Moyen", "#FFE08A"],
                ] as const
              ).map(([k, label, c]) => (
                <View key={k} style={styles.count} accessible accessibilityLabel={`${label} : ${counts[k] ?? 0}`}>
                  <T style={{ fontSize: 22, fontWeight: "700", color: c }}>{counts[k] ?? 0}</T>
                  <T style={{ fontSize: 12, fontWeight: "700", color: colors.onForestMuted }}>{label}</T>
                </View>
              ))}
            </View>
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 16, paddingTop: 14, gap: 8 }]}>
          {offline ? <Alert tone="warning">Sans réseau : priorités de la dernière mise à jour.</Alert> : null}
          {rows === null ? <ActivityIndicator color={colors.forest} /> : null}
          {rows && rows.length === 0 ? (
            <Panel style={{ alignItems: "center", gap: 6, paddingVertical: 24 }}>
              <Check size={28} color={colors.leaf} />
              <T style={{ fontWeight: "700" }}>Rien d&apos;urgent aujourd&apos;hui.</T>
            </Panel>
          ) : null}
          {(rows ?? []).map((r) => {
            const on = (picked ?? []).includes(r.id);
            const L = LEVEL[r.level] ?? LEVEL.medium!;
            const Icon = KIND_ICON[r.kind as keyof typeof KIND_ICON] ?? Footprints;
            const where = r.parcel?.centroid && fix ? formatDistance(distanceM(fix.position, r.parcel.centroid as [number, number])) : null;
            return (
              <View key={r.id} style={styles.row}>
                <Pressable
                  onPress={() => router.push(targetPath(r) as never)}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.level_label} : ${r.producer_name || r.parcel?.local_name || ""}, ${r.reason}`}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0 }}
                >
                  <IconBox Icon={Icon} tone={L.tone} size={46} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <T style={{ fontSize: 16, fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>
                        {r.producer_name || r.parcel?.local_name || "Parcelle"}
                      </T>
                      <T style={{ fontSize: 11, fontWeight: "700", color: L.color }}>{r.level_label}</T>
                    </View>
                    <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={2}>
                      {[r.reason, where].filter(Boolean).join(" · ")}
                    </T>
                    {r.planned ? <T style={{ fontSize: 12, fontWeight: "700", color: colors.info }}>Déjà à l&apos;agenda</T> : null}
                  </View>
                </Pressable>
                {r.parcel ? (
                  <Pressable
                    onPress={() => toggle(r.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel="Dans ma tournée"
                    style={[styles.pick, on && { backgroundColor: colors.forest }]}
                  >
                    {on ? <Check size={20} color="#fff" strokeWidth={2.6} /> : <Plus size={22} color={colors.forest} strokeWidth={2.4} />}
                  </Pressable>
                ) : (
                  <Pressable onPress={() => router.push("/agenda")} accessibilityRole="button" accessibilityLabel="Planifier" style={styles.pick}>
                    <CalendarPlus size={20} color={colors.forest} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.tour, { bottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>
            Ma tournée · {tour.count} visite{tour.count > 1 ? "s" : ""}
          </T>
          <T style={{ color: "#A7B7C4", fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
            {tour.meters ? `${formatDistance(Math.round(tour.meters * 1.3))} environ · ordre le plus court` : fix ? "Choisissez les visites" : "Touchez « Ma position » pour l'ordre de passage"}
          </T>
        </View>
        {!fix ? (
          <Pressable onPress={locate} accessibilityRole="button" style={styles.locate}>
            <T style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Ma position</T>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => url && void Linking.openURL(url)}
          disabled={!url}
          accessibilityRole="button"
          style={[styles.go, !url && { opacity: 0.5 }]}
        >
          <Navigation size={18} color={colors.night} />
          <T style={{ color: colors.night, fontWeight: "700", fontSize: 15 }}>Démarrer</T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: "row", gap: 8, marginTop: 18 },
  count: { flex: 1, borderRadius: radius.lg, backgroundColor: "rgba(255,255,255,0.1)", paddingVertical: 8, paddingHorizontal: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 12, ...shadow.card },
  pick: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  tour: { position: "absolute", left: 12, right: 12, height: 70, borderRadius: 24, backgroundColor: colors.night, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 18, paddingRight: 8 },
  locate: { height: 40, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.12)", justifyContent: "center" },
  go: { height: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", gap: 6 },
});
