import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { ChevronRight, MapPin, MessageSquareText, Phone, ScanLine, Search, UserPlus, UsersRound, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Initials } from "@/components/agent-ui";
import { isAlert, kindOf } from "@/components/priority-kind";
import { Alert, Button, T, initialsOf } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formatPhone } from "@/lib/phone";
import { pageColumn, NAV_CLEARANCE } from "@/lib/layout";
import { type Priority, targetPath } from "@/lib/round";
import { useSession } from "@/lib/session";
import { useTodayRound } from "@/lib/use-round";
import type { Organization, Paginated, Producer, WorkspaceContext } from "@/lib/types";
import { colors, fonts, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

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
      <View style={[styles.hero, { paddingTop: insets.top + 18 }]}>
        <StatusLight />
        <View style={[pageColumn, { width: "100%", paddingHorizontal: 20, gap: 18 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.title} accessibilityRole="header">
                Producteurs
              </T>
              <T style={styles.subtitle} numberOfLines={1}>
                {[org?.short_name || org?.name || membership?.organization_name, canView ? `${count} enrôlé${count > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ")}
              </T>
            </View>
            <Pressable onPress={() => router.push("/scanner")} accessibilityRole="button" accessibilityLabel="Scanner un QR code AgroID" style={styles.heroBtn}>
              <ScanLine size={22} color="#fff" strokeWidth={1.9} />
            </Pressable>
            {canCreate ? (
              <Pressable onPress={() => router.push("/producteurs/nouveau")} accessibilityRole="button" accessibilityLabel="Enrôler un producteur" style={[styles.heroBtn, { backgroundColor: colors.gold }]}>
                <UserPlus size={22} color={colors.night} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
          {canView ? (
            <View style={styles.search}>
              <Search size={21} color={colors.onForestMuted} strokeWidth={1.8} />
              <TextInput
                style={styles.searchInput}
                placeholder="Nom, village, téléphone, n° d'adhérent"
                placeholderTextColor={colors.onForestMuted}
                value={query}
                onChangeText={onSearch}
                accessibilityLabel="Rechercher un producteur"
                returnKeyType="search"
                autoCorrect={false}
              />
              {query ? (
                <Pressable onPress={() => onSearch("")} accessibilityRole="button" accessibilityLabel="Effacer" hitSlop={8}>
                  <X size={18} color={colors.onForestMuted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      <View style={[pageColumn, { paddingHorizontal: 20, marginTop: -24 }]}>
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
              const alert = key === "alerts" && n > 0;
              return (
                <Pressable
                  key={key}
                  onPress={() => setFilter(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${label} : ${n}`}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <T style={{ fontSize: 15, fontWeight: "600", color: on ? "#fff" : alert ? colors.danger : colors.ink }}>{label}</T>
                  <View style={[styles.chipCount, on && { backgroundColor: "rgba(255,255,255,0.2)" }, alert && !on && { backgroundColor: colors.dangerBg }]}>
                    <T style={{ fontSize: 13, fontWeight: "600", color: on ? "#fff" : alert ? colors.danger : colors.muted }}>{n}</T>
                  </View>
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
      style={{ flex: 1, backgroundColor: colors.surface }}
      data={(canView ? (filter === "all" ? items : picked) : []) as (Producer | Priority)[]}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      refreshControl={<RefreshControl refreshing={loading && items.length > 0} onRefresh={() => load()} tintColor={colors.forest} />}
      onEndReached={more}
      onEndReachedThreshold={0.4}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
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
            pressed && { backgroundColor: colors.subtle },
          ]}
        >
          <Initials text={initialsOf(p.first_name, p.last_name)} seed={p.id} size={52} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <T style={{ fontSize: 17, fontWeight: "600", flexShrink: 1 }} numberOfLines={1}>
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
              <T style={{ fontSize: 14, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
                {p.locality_text || "Village non renseigné"}
                {p.assignment?.membership_number ? ` · n° ${p.assignment.membership_number}` : ""}
              </T>
            </View>
            {p.producer_code ? (
              <T mono style={{ fontSize: 12, color: colors.forest, marginTop: 3 }} numberOfLines={1}>
                {p.producer_code}
              </T>
            ) : null}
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
  hero: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingBottom: 48 },
  title: { color: "#fff", fontSize: 28, fontWeight: "600" },
  subtitle: { color: colors.onForestMuted, fontSize: 15, marginTop: 2 },
  heroBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", paddingHorizontal: 18 },
  searchInput: { flex: 1, minWidth: 0, color: "#fff", fontSize: 16, fontFamily: fonts.sans, outlineStyle: "none" } as object,
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: 23, backgroundColor: colors.canvas, ...shadow.card },
  chipOn: { backgroundColor: colors.forest },
  chipCount: { minWidth: 26, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  kind: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 1 },
  row: { marginHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.canvas, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 14, ...shadow.card },
  call: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  empty: { marginHorizontal: 20, alignItems: "center", backgroundColor: colors.canvas, borderRadius: 24, paddingVertical: 32, paddingHorizontal: 20, ...shadow.card },
});
