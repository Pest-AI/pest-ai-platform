import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import {
  Bug,
  Check,
  ChevronLeft,
  CircleDot,
  Droplet,
  Eye,
  Leaf,
  Package,
  Shovel,
  ShieldAlert,
  Sprout,
  Volume2,
  Wheat,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { Alert, T } from "@/components/ui";
import { canPlayAudio, useAdviceAudio } from "@/lib/advice-audio";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type LocalCheck, type Pack, todayIso } from "@/lib/itinerary";
import { loadMyFields, localChecks } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import { type Task, weekTasks } from "@/lib/producer-fields";
import { type ProducerLang, producerLang } from "@/lib/producer-lang";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

type AdviceList = components["schemas"]["AdviceList"];

export const STEP_ICONS: Record<string, LucideIcon> = {
  land_preparation: Shovel,
  nursery: Sprout,
  sowing: Sprout,
  transplanting: Leaf,
  irrigation: Droplet,
  fertilization: Package,
  weeding: Leaf,
  scouting: Eye,
  phytosanitary: Bug,
  harvest: Wheat,
};

/**
 * Mes travaux (lot 20B, maquette « Mes travaux ») : ce qu'il y a à faire cette semaine dans
 * ses champs, à cocher d'un toucher (sans réseau, envoyé plus tard), à écouter quand le conseil
 * existe en voix ; puis ce qui vient plus tard.
 */
export default function MyTasksScreen() {
  const { cycle } = useLocalSearchParams<{ cycle?: string }>();
  const { status, workspace, me, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [pack, setPack] = useState<Pack | null>(null);
  const [local, setLocal] = useState<LocalCheck[]>([]);
  const [voiced, setVoiced] = useState<Set<string>>(new Set());
  const [lang, setLang] = useState<ProducerLang>("fr");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useAdviceAudio(workspace, lang, expire);

  const load = useCallback(
    async (network = true) => {
      if (!workspace) return;
      const p = network
        ? ((await loadMyFields(workspace).catch(() => null))?.pack ?? null)
        : await cachedOnly<Pack>("/api/v1/me/fields/", { workspace });
      setPack(p);
      setLocal(await localChecks(workspace, p));
      setLoading(false);
    },
    [workspace],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      void producerLang(me?.preferred_language).then((l) => {
        setLang(l);
        if (workspace)
          void cachedGet<AdviceList>(api, "/api/v1/me/advice/", { workspace, query: { lang: l } })
            .then((r) => setVoiced(new Set(r.data.voice_available ? r.data.items.map((i) => i.id) : [])))
            .catch(() => undefined);
      });
    }, [load, me?.preferred_language, workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const today = todayIso();
  const filtered = pack && cycle ? { ...pack, cycles: pack.cycles.filter((c) => c.id === cycle) } : pack;
  const { week, later, done, total } = filtered ? weekTasks(filtered, local, today) : { week: [], later: [], done: 0, total: 0 };
  const many = (filtered?.cycles.length ?? 0) > 1;

  async function toggle(t: Task) {
    if (t.step.fromCycle || !t.view.cycle.editable) return;
    const key = `${t.view.cycle.id}:${t.step.id}`;
    setBusy(key);
    setError(null);
    const next = t.done ? "undone" : "done";
    try {
      const sent = await submitOp(api, {
        workspace: workspace as string,
        entity_type: "itinerary_check",
        params: { cycle: t.view.cycle.id },
        payload: { step: t.step.id, status: next, done_on: next === "done" ? today : null, note: "", client_created_at: new Date().toISOString() },
        label: `${next === "done" ? "Fait" : "Annulé"} : ${t.step.title} · ${t.view.cycle.parcel.local_name || t.view.cycle.parcel.agroid}`,
      });
      await load(sent.kind === "applied");
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  }

  const row = (t: Task, soft = false) => {
    const Icon = STEP_ICONS[t.step.kind] ?? CircleDot;
    const key = `${t.view.cycle.id}:${t.step.id}`;
    const adviceId = `${t.view.cycle.id}:step:${t.step.id}`;
    const late = t.step.state === "late" && !t.done;
    const canVoice = !soft && voiced.has(adviceId) && canPlayAudio();
    return (
      <View key={key} style={[styles.row, soft && styles.soft]}>
        <View style={[styles.icon, late && { backgroundColor: colors.dangerBg }, soft && { backgroundColor: "transparent" }]}>
          {late ? <ShieldAlert size={22} color={colors.danger} /> : <Icon size={22} color={soft ? "#8A9AA6" : colors.forest} strokeWidth={2} />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={[styles.title, soft && { color: "#8A9AA6" }, t.done && { textDecorationLine: "line-through", color: colors.muted }]} numberOfLines={2}>
            {t.step.title}
          </T>
          <T style={{ fontSize: 13, fontWeight: "700", color: late ? colors.danger : colors.muted }} numberOfLines={1}>
            {[t.when, many ? t.view.cycle.crop : "", t.step.inputs].filter(Boolean).join(" · ")}
          </T>
        </View>
        {soft ? null : (
          <>
            {canVoice ? (
              <Pressable onPress={() => void audio.toggle(adviceId)} accessibilityRole="button" accessibilityLabel={`Écouter : ${t.step.title}`} style={styles.speaker}>
                {audio.loading === adviceId ? <ActivityIndicator color={colors.night} size="small" /> : <Volume2 size={20} color={colors.night} />}
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => void toggle(t)}
              disabled={busy === key || t.step.fromCycle || !t.view.cycle.editable}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: t.done, busy: busy === key }}
              accessibilityLabel={
                !t.view.cycle.editable
                  ? `${t.step.title} : ${t.done ? "fait" : "à faire"}, validé par votre agent`
                  : t.done
                    ? `${t.step.title} : fait. Toucher pour annuler`
                    : `Marquer fait : ${t.step.title}`
              }
              style={[styles.check, t.done && { backgroundColor: colors.leaf, borderColor: colors.leaf }, !t.view.cycle.editable && !t.done && { borderStyle: "dashed" }]}
            >
              {busy === key ? <ActivityIndicator color={colors.forest} size="small" /> : <Check size={22} color={t.done ? "#fff" : "#C9D6CF"} strokeWidth={3} />}
            </Pressable>
          </>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
          <View style={[formColumn, { gap: 16 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={{ flex: 1, color: "#fff", fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
                Mes travaux
              </T>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }} accessibilityLabel={`Cette semaine : ${done} sur ${total} faits`}>
              <T style={{ color: "#fff", fontWeight: "700" }}>Cette semaine</T>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${total ? (done / total) * 100 : 0}%` }]} />
              </View>
              <T style={{ color: colors.gold, fontWeight: "700" }}>
                {done}/{total}
              </T>
            </View>
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -24, gap: 10 }]}>
          {error || audio.error ? <Alert>{error ?? audio.error}</Alert> : null}
          {loading && !pack ? (
            <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />
          ) : week.length ? (
            week.map((t) => row(t))
          ) : (
            <View style={[styles.row, { justifyContent: "center" }]}>
              <Check size={22} color={colors.success} />
              <T style={{ fontWeight: "700", color: colors.success }}>Rien à faire cette semaine</T>
            </View>
          )}
          {later.length ? (
            <>
              <T style={{ fontSize: 15, fontWeight: "700", color: colors.muted, marginTop: 10 }}>Plus tard</T>
              {later.map((t) => row(t, true))}
            </>
          ) : null}
          {week.some((t) => !t.view.cycle.editable) ? (
            <T style={{ color: colors.muted, fontSize: 13, fontWeight: "700", textAlign: "center", marginTop: 6 }}>
              Les travaux suivis par votre coopérative sont validés par votre agent.
            </T>
          ) : null}
          {!pack && !loading ? <T style={{ color: colors.muted, fontWeight: "700", textAlign: "center" }}>Ouvrez l&apos;app une fois avec le réseau pour voir vos travaux.</T> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 46 },
  bar: { flex: 1, height: 10, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 999, backgroundColor: colors.gold },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 80, borderRadius: 24, backgroundColor: colors.canvas, paddingVertical: 10, paddingLeft: 12, paddingRight: 10, ...shadow.card },
  soft: { backgroundColor: "#EDF1EE", shadowOpacity: 0, elevation: 0, minHeight: 60 },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 17, fontWeight: "700" },
  speaker: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  check: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: "#C9D6CF", alignItems: "center", justifyContent: "center" },
});
