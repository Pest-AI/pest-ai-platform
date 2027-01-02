import { Redirect, useFocusEffect, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { CalendarCheck2, Check, ChevronRight, ClipboardCheck, Flag, MapPin, Target, UserPlus } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Pill, type Tone } from "@/components/agent-ui";
import { PLANNING_TABS, SegmentTabs } from "@/components/segment-tabs";
import { Alert, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { byVillage, counts, dueLabel, isLate, type MyPlan, type PlanTab, type PlanTask, progress, tasksFor } from "@/lib/campaign-plan";
import { api } from "@/lib/client";
import { todayIso } from "@/lib/itinerary";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { useSession } from "@/lib/session";
import { colors, radius, shadow } from "@/theme";

const PATH = "/api/v1/campaign-plan/mine/";

const TABS: { key: PlanTab; label: string }[] = [
  { key: "done", label: "Fait" },
  { key: "week", label: "Semaine" },
  { key: "later", label: "Plus tard" },
];

const KIND: Record<string, { Icon: LucideIcon; tone: Tone }> = {
  stage: { Icon: Flag, tone: "forest" },
  enrol_objective: { Icon: UserPlus, tone: "info" },
  control_visit: { Icon: ClipboardCheck, tone: "warning" },
};

/**
 * Mon programme (ADR-0016) : ce que l'agent a à faire dans la campagne en cours, généré au
 * lancement de la frise : tâches de l'étape, objectifs d'enrôlement de la semaine, visites de
 * contrôle aux étapes clés, regroupées par village.
 */
export default function ProgrammeScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [plan, setPlan] = useState<MyPlan | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<PlanTab>("week");

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const r = await cachedGet<MyPlan>(api, PATH, { workspace });
      setPlan(r.data);
      setOffline(r.offline);
      setError(null);
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError("Programme indisponible pour le moment.");
    }
  }, [workspace, expire]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const today = todayIso();
  const tasks = plan?.tasks ?? [];
  const n = counts(tasks, today);
  const shown = byVillage(tasksFor(tasks, tab, today));
  const stage = plan?.campaign?.stage;
  const week = plan?.week ?? { done: 0, total: 0 };
  const late = tasks.filter((t) => isLate(t, today)).length;

  const open = (t: PlanTask) => {
    if (t.parcel) router.push({ pathname: "/parcelles/[id]", params: { id: t.parcel.id } });
    else if (t.kind === "enrol_objective") router.push("/producteurs/nouveau");
  };

  const card = (t: PlanTask) => {
    const k = KIND[t.kind] ?? { Icon: Flag, tone: "forest" as Tone };
    const done = t.status === "done";
    const overdue = isLate(t, today);
    const tappable = !!t.parcel || (t.kind === "enrol_objective" && !done);
    const who = [t.producer?.name, t.parcel?.local_name || t.parcel?.agroid].filter(Boolean).join(" · ");
    return (
      <Pressable
        key={t.id}
        onPress={() => open(t)}
        disabled={!tappable}
        accessibilityRole={tappable ? "button" : undefined}
        accessibilityLabel={`${t.title}, ${dueLabel(t, today)}${who ? `, ${who}` : ""}`}
        style={({ pressed }) => [styles.card, done && styles.cardDone, pressed && { opacity: 0.9 }]}
      >
        <IconBox Icon={done ? Check : k.Icon} tone={done ? "success" : overdue ? "danger" : k.tone} size={46} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T style={[styles.cardTitle, done && { color: colors.muted }]} numberOfLines={2}>
            {t.title}
          </T>
          {who ? (
            <T style={styles.cardSub} numberOfLines={1}>
              {who}
            </T>
          ) : t.detail ? (
            <T style={styles.cardSub} numberOfLines={2}>
              {t.detail}
            </T>
          ) : null}
          {t.kind === "enrol_objective" && t.target ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
              <View style={styles.miniBar}>
                <View style={[styles.miniFill, { width: `${progress(t) * 100}%` }]} />
              </View>
              <T style={{ fontSize: 13, fontWeight: "600", color: colors.forest }}>
                {t.achieved}/{t.target}
              </T>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", marginTop: 2 }}>
            <Pill label={dueLabel(t, today)} tone={done ? "success" : overdue ? "danger" : "neutral"} />
          </View>
        </View>
        {tappable ? <ChevronRight size={20} color={colors.muted} /> : null}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <GreenBand bottom={60}>
          <View style={[formColumn, { width: "100%" }]}>
            <BandTitle
              title="Mon programme"
              subtitle={plan?.campaign?.name ?? "Campagne en cours"}
              onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
            />
            {stage ? (
              <View style={styles.stageRow}>
                <View style={styles.stageChip}>
                  <T style={{ color: colors.night, fontWeight: "600", fontSize: 13 }}>
                    Étape {stage.index}/7 · {stage.label}
                  </T>
                </View>
                <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "500" }}>
                  Jour {stage.day}
                  {stage.planned_days ? ` sur ${stage.planned_days}` : ""}
                </T>
              </View>
            ) : null}
          </View>
        </GreenBand>

        <View style={[formColumn, { paddingHorizontal: 16, marginTop: 12, gap: 12 }]}>
          <SegmentTabs tabs={PLANNING_TABS} active="campagne" />
          <View style={styles.weekCard} accessibilityLabel={`Cette semaine : ${week.done} sur ${week.total} faites`}>
            <IconBox Icon={CalendarCheck2} tone="forest" size={46} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <T style={{ fontWeight: "600", fontSize: 16 }}>Cette semaine</T>
                <T style={{ fontWeight: "600", fontSize: 16, color: colors.forest }}>
                  {week.done}/{week.total}
                </T>
              </View>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${week.total ? (week.done / week.total) * 100 : 0}%` }]} />
              </View>
              {late ? (
                <T style={{ fontSize: 13, fontWeight: "500", color: colors.danger }}>
                  {late} en retard
                </T>
              ) : null}
            </View>
          </View>

          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[styles.tab, on && styles.tabOn]}
                >
                  <T style={[styles.tabText, on && { color: "#fff" }]}>
                    {t.label} {n[t.key] ? `· ${n[t.key]}` : ""}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {offline ? <Alert tone="warning">Sans réseau : programme de la dernière mise à jour.</Alert> : null}
          {error ? <Alert>{error}</Alert> : null}

          {plan === null && !error ? (
            <ActivityIndicator color={colors.forest} style={{ marginTop: 30 }} />
          ) : plan && !plan.campaign ? (
            <View style={styles.empty}>
              <Target size={28} color={colors.muted} />
              <T style={styles.emptyText}>Pas encore de programme : il arrive quand votre coopérative lance sa campagne.</T>
            </View>
          ) : shown.length === 0 && plan ? (
            <View style={styles.empty}>
              <Check size={28} color={colors.success} />
              <T style={[styles.emptyText, { color: colors.success }]}>
                {tab === "done" ? "Rien de fait pour l'instant." : tab === "week" ? "Rien à faire cette semaine." : "Rien de prévu plus tard."}
              </T>
            </View>
          ) : (
            shown.map((g) => (
              <View key={g.village || "_"} style={{ gap: 8 }}>
                {g.village ? (
                  <View style={styles.village}>
                    <MapPin size={15} color={colors.muted} />
                    <T style={styles.villageText}>{g.village}</T>
                    <T style={{ color: colors.muted, fontSize: 13 }}>· {g.tasks.length}</T>
                  </View>
                ) : null}
                {g.tasks.map(card)}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  stageRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stageChip: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  weekCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: radius.xl, padding: 14, ...shadow.card },
  bar: { height: 8, borderRadius: 999, backgroundColor: colors.brand50, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 999, backgroundColor: colors.leaf },
  tabs: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: 999, padding: 4, ...shadow.card },
  tab: { flex: 1, minHeight: 42, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: colors.forest },
  tabText: { fontWeight: "600", fontSize: 14, color: colors.muted },
  card: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 12, ...shadow.card },
  cardDone: { backgroundColor: "#F5F7F6", shadowOpacity: 0, elevation: 0 },
  cardTitle: { fontSize: 16, fontWeight: "600" },
  cardSub: { fontSize: 13, fontWeight: "500", color: colors.muted },
  miniBar: { flex: 1, height: 6, borderRadius: 999, backgroundColor: colors.brand50, overflow: "hidden" },
  miniFill: { height: "100%", backgroundColor: colors.forest, borderRadius: 999 },
  village: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, paddingHorizontal: 4 },
  villageText: { fontWeight: "600", fontSize: 15 },
  empty: { alignItems: "center", gap: 10, paddingVertical: 30, paddingHorizontal: 20 },
  emptyText: { textAlign: "center", fontWeight: "500", color: colors.muted },
});
