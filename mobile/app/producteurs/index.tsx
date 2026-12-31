import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { ChevronRight, MapPin, MessageSquareText, Phone, ScanLine, Search, UserPlus, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Initials, RoundButton } from "@/components/agent-ui";
import { isAlert, kindOf } from "@/components/priority-kind";
import { Alert, Button, Input, T, initialsOf } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formatPhone } from "@/lib/phone";
import { pageColumn, useLayout } from "@/lib/layout";
import { type Priority, targetPath } from "@/lib/round";
import { useSession } from "@/lib/session";
import { useTodayRound } from "@/lib/use-round";
import type { Organization, Paginated, Producer, WorkspaceContext } from "@/lib/types";
import { colors, radius, shadow } from "@/theme";

type Filter = "all" | "tour" | "alerts";

/** Un producteur par ligne : sa priorité la plus grave (les priorités arrivent déjà classées). */
function byProducer(rows: Priority[]): Priority[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = r.producer_id ?? r.producer_name ?? r.id;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Producteurs de l'espace (app agent V2) : registre, recherche, appel direct, et deux filtres
 * tirés de la tournée du jour : « À visiter » et « Alertes » (maladie, demande d'aide, urgence).
 */
export default function ProducersScreen() {
  const { status, me, workspace, expire } = useSession();
  const router = useRouter();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const [org, setOrg] = useState<Organization | null>(null);
  const [canView, setCanView] = useState<boolean | null>(null);
  const [canCreate, setCanCreate] = useState(false);
  const [items, setItems] = useState<Producer[]>([]);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const { rows, round } = useTodayRound(workspace);

  const handle = useCallback(
    async (e: unknown) => {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof NetworkError || e instanceof ApiError ? e.message : "Une erreur est survenue.");
    },
    [expire],
  );

  const loadPage = useCallback(
    async (page: number, q: string) => {
      const data = await api.request<Paginated<Producer>>("/api/v1/producers/", {
        workspace,
        query: { page, q: q || undefined },
      });
      setCount(data.count);
      setNext(data.next ? page + 1 : null);
      setItems((prev) => (page === 1 ? data.results : [...prev, ...data.results]));
    },
    [workspace],
  );

  const load = useCallback(
    async (q = query) => {
      if (!workspace) return;
      setError(null);
      setLoading(true);
      try {
        const [organization, context] = await Promise.all([
          api.request<Organization>("/api/v1/organization/", { workspace }),
          api.request<WorkspaceContext>("/api/v1/workspace/", { workspace }),
        ]);
        setOrg(organization);
        const allowed = context.permissions.includes("producers.view");
        setCanView(allowed);
        setCanCreate(context.permissions.includes("producers.create"));
        if (allowed) await loadPage(1, q);
      } catch (e) {
        await handle(e);
      } finally {
        setLoading(false);
      }
    },
    [workspace, query, loadPage, handle],
  );

  useEffect(() => {
    void load("");
    // Chargement initial uniquement ; la recherche relance `load` elle-même.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const tourRows = byProducer(round.todo);
  const alertRows = byProducer((rows ?? []).filter(isAlert));
  const flagged = new Map<string, Priority>();
  for (const r of rows ?? []) if (r.producer_id && !flagged.has(r.producer_id)) flagged.set(r.producer_id, r);
  const q = query.trim().toLowerCase();
  const picked = (filter === "tour" ? tourRows : alertRows).filter((r) => !q || r.producer_name.toLowerCase().includes(q) || r.producer_phone.replace(/\s/g, "").includes(q.replace(/\s/g, "")));

  function onSearch(text: string) {
    setQuery(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => void load(text.trim()), 350);
  }

  async function more() {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    try {
      await loadPage(next, query.trim());
    } catch (e) {
      await handle(e);
    } finally {
      setLoadingMore(false);
    }
  }

  const header = (
    <View>
      <GreenBand bottom={48}>
        <View style={[pageColumn, { width: "100%" }]}>
          <BandTitle
            title="Producteurs"
            subtitle={org?.short_name || org?.name || membership?.organization_name || undefined}
            right={
              <View style={{ flexDirection: "row", gap: 8 }}>
                <RoundButton Icon={ScanLine} label="Scanner une carte AgroID" onPress={() => router.push("/scanner")} />
                {canCreate ? <RoundButton Icon={UserPlus} label="Enrôler un producteur" gold onPress={() => router.push("/producteurs/nouveau")} /> : null}
              </View>
            }
          />
        </View>
      </GreenBand>

      <View style={[pageColumn, { paddingHorizontal: layout.rail ? 24 : 20, marginTop: -28 }]}>
        {canView ? (
          <View style={styles.search}>
            <Input
              icon={<Search size={20} color={colors.muted} />}
              placeholder="Nom, village, téléphone, n° d'adhérent"
              value={query}
              onChangeText={onSearch}
              accessibilityLabel="Rechercher un producteur"
              returnKeyType="search"
              autoCorrect={false}
              end={!loading || count ? <T style={styles.count}>{count}</T> : undefined}
            />
          </View>
        ) : null}

        {canView ? (
          <View style={styles.chips} accessibilityRole="tablist">
            {(
              [
                ["all", "Tous", count],
                ["tour", "À visiter", tourRows.length],
                ["alerts", "Alertes", alertRows.length],
              ] as const
            ).map(([key, label, n]) => {
              const on = filter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setFilter(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${label} : ${n}`}
                  style={[styles.chip, on && styles.chipOn, key === "alerts" && !on && n > 0 && { borderColor: colors.danger }]}
                >
                  <T style={{ fontSize: 14, fontWeight: "600", color: on ? "#fff" : key === "alerts" && n > 0 ? colors.danger : colors.ink }}>{`${label} · ${n}`}</T>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {error ? (
          <View style={{ marginTop: 14, gap: 10 }}>
            <Alert>{error}</Alert>
            <Button label="Réessayer" variant="secondary" onPress={() => load()} />
          </View>
        ) : null}
        {canView === false ? (
          <View style={{ marginTop: 14 }}>
            <Alert tone="info">Le registre des producteurs n&apos;est pas accessible avec votre rôle.</Alert>
          </View>
        ) : null}
      </View>
    </View>
  );

  return (
    <FlatList
      key={`colonnes-${layout.columns}`}
      numColumns={layout.columns}
      columnWrapperStyle={layout.columns > 1 ? { gap: 12, paddingHorizontal: 24, ...pageColumn } : undefined}
      style={{ flex: 1, backgroundColor: colors.surface }}
      data={(canView ? (filter === "all" ? items : picked) : []) as (Producer | Priority)[]}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={loading && items.length > 0} onRefresh={() => load()} tintColor={colors.forest} />}
      onEndReached={more}
      onEndReachedThreshold={0.4}
      ItemSeparatorComponent={() => <View style={{ height: layout.columns > 1 ? 12 : 8 }} />}
      ListHeaderComponentStyle={{ marginBottom: 14 }}
      renderItem={({ item }) => {
        if (filter !== "all") {
          const r = item as Priority;
          const K = kindOf(r);
          return (
            <Pressable
              onPress={() => router.push((r.producer_id ? `/producteurs/${r.producer_id}` : targetPath(r)) as never)}
              accessibilityRole="button"
              accessibilityLabel={`${r.producer_name} : ${K.label}, ${r.reason}`}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.subtle }]}
            >
              <View style={[styles.kind, { backgroundColor: K.bg }]}>
                <K.Icon size={20} color={K.fg} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                  {r.producer_name || r.parcel?.local_name || "Producteur"}
                </T>
                <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={2}>
                  {r.reason}
                </T>
              </View>
              {r.producer_phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${r.producer_phone.replace(/\s/g, "")}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Appeler ${formatPhone(r.producer_phone)}`}
                  hitSlop={8}
                  style={styles.call}
                >
                  <Phone size={20} color={colors.forest} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        }
        const p = item as Producer;
        const flag = flagged.get(p.id);
        const K = flag ? kindOf(flag) : null;
        return (
        <Pressable
          onPress={() => router.push(`/producteurs/${p.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${p.first_name} ${p.last_name}`}
          style={({ pressed }) => [
            styles.row,
            layout.columns > 1 && { flex: 1, marginHorizontal: 0, maxWidth: `${100 / layout.columns}%` },
            pressed && { backgroundColor: colors.subtle },
          ]}
        >
          <Initials text={initialsOf(p.first_name, p.last_name)} seed={p.id} size={46} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <T style={{ fontSize: 16, fontWeight: "600", flexShrink: 1 }} numberOfLines={1}>
                {p.first_name} {p.last_name}
              </T>
              {p.sms_consent ? <MessageSquareText size={15} color={colors.leaf} strokeWidth={2.2} accessibilityLabel="Accepte les SMS" /> : null}
              {K ? (
                <View style={[styles.tag, { backgroundColor: K.bg }]}>
                  <T style={{ fontSize: 12, fontWeight: "500", color: K.fg }} numberOfLines={1}>
                    {K.label}
                  </T>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
              <MapPin size={13} color={colors.muted} />
              <T style={{ fontSize: 13, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
                {p.locality_text || "Village non renseigné"}
                {p.assignment?.membership_number ? ` · ${p.assignment.membership_number}` : ""}
              </T>
            </View>
          </View>
          {p.phone_number ? (
            <Pressable
              onPress={() => Linking.openURL(`tel:${p.phone_number}`)}
              accessibilityRole="button"
              accessibilityLabel={`Appeler ${formatPhone(p.phone_number)}`}
              hitSlop={8}
              style={styles.call}
            >
              <Phone size={20} color={colors.forest} />
            </Pressable>
          ) : null}
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
        );
      }}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={colors.forest} style={{ marginTop: 24 }} />
        ) : canView && !error ? (
          <View style={styles.empty}>
            <UsersRound size={28} color={colors.forest} />
            <T style={{ fontSize: 16, fontWeight: "600", marginTop: 10, textAlign: "center" }}>
              {filter === "tour"
                ? "Aucune visite prévue aujourd'hui"
                : filter === "alerts"
                  ? "Aucune alerte en ce moment"
                  : query
                    ? `Aucun résultat pour « ${query} »`
                    : "Aucun producteur pour le moment"}
            </T>
            {!query && filter === "all" ? (
              <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
                Touchez le bouton + de la barre du bas pour enrôler le premier.
              </T>
            ) : null}
          </View>
        ) : undefined
      }
      ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.forest} style={{ marginTop: 16 }} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  search: { borderRadius: radius.lg, ...shadow.card, shadowOpacity: 0.12, shadowRadius: 14 },
  count: { fontSize: 15, fontWeight: "700", paddingRight: 16, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  kind: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 1 },
  row: {
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  call: {
    width: 46,
    height: 46,
    borderRadius: 21,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    marginHorizontal: 20,
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderRadius: radius.xl,
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
});
