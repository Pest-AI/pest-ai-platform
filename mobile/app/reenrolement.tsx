import { Redirect, useRouter } from "expo-router";
import { CircleCheck, CircleX, Search, UserPlus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";

import { BandTitle, GreenBand, Initials, Pill } from "@/components/agent-ui";
import { Alert, Input, T, initialsOf } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { pageColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit, useOutbox } from "@/lib/outbox";
import {
  type Decision,
  type Roster,
  campaignToEnrol,
  filterRows,
  queuedDecisions,
  withQueued,
} from "@/lib/reenrolment";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import type { Paginated } from "@/lib/types";
import { colors, radius, shadow } from "@/theme";

type Campaign = components["schemas"]["Campaign"];

/**
 * Ré-enrôlement (lot 24J) : au début d'une campagne, l'agent confirme d'un geste qui continue et
 * qui ne continue pas, les producteurs de la campagne précédente en tête. Parcelles et AgroID
 * suivent le producteur. Hors ligne : la liste vient de la dernière copie et les gestes partent
 * au retour du réseau.
 */
export default function ReenrolmentScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const { ops } = useOutbox();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [roster, setRoster] = useState<Roster | null>(null);
  const [offline, setOffline] = useState(false);
  const [done, setDone] = useState<Map<string, Decision>>(new Map());
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace || workspace === "personal") return;
    setError(null);
    try {
      const list = await cachedGet<Paginated<Campaign>>(api, "/api/v1/campaigns/", { workspace });
      const current = campaignToEnrol(list.data.results);
      setCampaign(current);
      if (current) {
        const r = await cachedGet<Roster>(api, `/api/v1/campaigns/${current.id}/enrolment/`, { workspace });
        setRoster(r.data);
        setOffline(r.offline || list.offline);
        setDone(new Map());
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(
        e instanceof NetworkError
          ? "Pas de réseau et pas encore de copie de la liste : ouvrez cet écran une fois avec du réseau."
          : e instanceof ApiError
            ? e.message
            : "Une erreur est survenue.",
      );
    } finally {
      setLoading(false);
    }
  }, [workspace, expire]);

  useEffect(() => {
    void load();
  }, [load]);

  const view = useMemo(() => {
    if (!roster || !campaign) return null;
    const queued = queuedDecisions(ops, campaign.id);
    for (const [k, v] of done) if (!queued.has(k)) queued.set(k, v);
    return withQueued(roster, queued);
  }, [roster, campaign, ops, done]);

  const decide = async (producerId: string, name: string, decision: Decision) => {
    if (!campaign || !workspace) return;
    setBusy(producerId);
    setError(null);
    try {
      await submit(api, {
        workspace,
        entity_type: "campaign_enrolment",
        params: { campaign: campaign.id },
        payload: { producer: producerId, status: decision },
        label: `${decision === "enrolled" ? "Continue" : "Ne continue pas"} : ${name} · ${campaign.name}`,
      });
      setDone((prev) => new Map(prev).set(producerId, decision));
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Geste non enregistré.");
    } finally {
      setBusy(null);
    }
  };

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace || workspace === "personal") return <Redirect href="/accueil" />;

  const rows = view ? filterRows(view.producers, filter, query) : [];
  const c = view?.counts;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <GreenBand bottom={20}>
        <View style={[pageColumn, { width: "100%" }]}>
          <BandTitle
            title="Ré-enrôlement"
            subtitle={campaign ? campaign.name : undefined}
            onBack={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))}
          />
          {c ? (
            <View style={styles.counts}>
              <Count value={c.returning} label={`ré-enrôlés${c.previous ? ` sur ${c.previous}` : ""}`} />
              <Count value={c.new} label="nouveaux" />
              <Count value={c.left} label="ne continuent pas" />
              <Count value={c.pending} label="à confirmer" gold={c.pending > 0} />
            </View>
          ) : null}
        </View>
      </GreenBand>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.forest} />
      ) : !campaign ? (
        <View style={[pageColumn, styles.pad]}>
          <Alert tone="info">Aucune campagne en cours ou prévue : la coopérative la crée d’abord.</Alert>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.producer.id}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} tintColor={colors.forest} />}
          contentContainerStyle={[pageColumn, styles.pad]}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 10 }}>
              {error ? <Alert tone="danger">{error}</Alert> : null}
              {offline ? <Alert tone="warning">Sans réseau : liste de la dernière copie, vos gestes partiront au retour du réseau.</Alert> : null}
              {view?.previous_campaign ? (
                <T style={styles.muted}>Campagne précédente : {view.previous_campaign.name}. Ses producteurs sont en tête.</T>
              ) : (
                <T style={styles.muted}>Première campagne de la coopérative : confirmez les producteurs enrôlés.</T>
              )}
              <Input value={query} onChangeText={setQuery} placeholder="Nom, village ou section" icon={<Search size={18} color={colors.muted} />} />
              <View style={styles.tabs}>
                {(["pending", "all"] as const).map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setFilter(f)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filter === f }}
                    style={[styles.tab, filter === f && styles.tabOn]}
                  >
                    <T style={[styles.tabText, filter === f && { color: "#fff" }]}>{f === "pending" ? "À confirmer" : "Tous"}</T>
                  </Pressable>
                ))}
                <Pressable onPress={() => router.push("/producteurs/nouveau")} accessibilityRole="button" style={styles.add}>
                  <UserPlus size={16} color={colors.forest} />
                  <T style={styles.addText}>Nouveau</T>
                </Pressable>
              </View>
            </View>
          }
          ListEmptyComponent={
            <T style={[styles.muted, { textAlign: "center", marginTop: 24 }]}>
              {filter === "pending" ? "Tout le monde est confirmé." : "Aucun producteur."}
            </T>
          }
          renderItem={({ item: r }) => {
            const name = `${r.producer.first_name} ${r.producer.last_name}`.trim();
            const where = [r.producer.locality, r.producer.section].filter(Boolean).join(" · ");
            return (
              <View style={styles.card}>
                <View style={styles.row}>
                  <Initials text={initialsOf(r.producer.first_name, r.producer.last_name)} seed={r.producer.id} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T style={styles.name} numberOfLines={1}>
                      {name}
                    </T>
                    <T style={styles.muted} numberOfLines={1}>
                      {[where, `${r.parcels} parcelle${r.parcels > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
                    </T>
                  </View>
                  {r.previous ? <Pill label="Campagne d’avant" tone="info" /> : <Pill label="Nouveau" tone="neutral" />}
                </View>
                <View style={styles.actions}>
                  <Choice
                    label="Continue"
                    on={r.status === "enrolled"}
                    tone="ok"
                    disabled={busy === r.producer.id}
                    onPress={() => void decide(r.producer.id, name, "enrolled")}
                  />
                  <Choice
                    label="Ne continue pas"
                    on={r.status === "left"}
                    tone="no"
                    disabled={busy === r.producer.id}
                    onPress={() => void decide(r.producer.id, name, "left")}
                  />
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

function Count({ value, label, gold }: { value: number; label: string; gold?: boolean }) {
  return (
    <View style={styles.count}>
      <T style={[styles.countValue, gold && { color: colors.gold }]}>{value}</T>
      <T style={styles.countLabel}>{label}</T>
    </View>
  );
}

function Choice({ label, on, tone, disabled, onPress }: { label: string; on: boolean; tone: "ok" | "no"; disabled?: boolean; onPress: () => void }) {
  const Icon = tone === "ok" ? CircleCheck : CircleX;
  const fg = on ? "#fff" : tone === "ok" ? colors.forest : colors.danger;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      style={({ pressed }) => [
        styles.choice,
        on && { backgroundColor: tone === "ok" ? colors.forest : colors.danger, borderColor: "transparent" },
        (pressed || disabled) && { opacity: 0.7 },
      ]}
    >
      <Icon size={18} color={fg} />
      <T style={[styles.choiceText, { color: fg }]}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  counts: { flexDirection: "row", gap: 8, marginTop: 14 },
  count: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: radius.lg, paddingVertical: 8, paddingHorizontal: 6 },
  countValue: { color: "#fff", fontSize: 20, fontWeight: "700" },
  countLabel: { color: "rgba(255,255,255,0.8)", fontSize: 11.5 },
  muted: { color: colors.muted, fontSize: 13 },
  tabs: { flexDirection: "row", gap: 8, alignItems: "center" },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  tabText: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  add: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  addText: { color: colors.forest, fontWeight: "700", fontSize: 13.5 },
  card: { backgroundColor: colors.canvas, borderRadius: radius.xl, padding: 12, marginBottom: 10, gap: 10, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  actions: { flexDirection: "row", gap: 8 },
  choice: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 46,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  choiceText: { fontSize: 14.5, fontWeight: "700" },
});
