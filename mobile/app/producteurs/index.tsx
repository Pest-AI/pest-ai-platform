import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { ChevronRight, MapPin, MessageSquareText, Phone, ScanLine, Search, UserPlus, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Initials, RoundButton } from "@/components/agent-ui";
import { Alert, Button, Input, T, initialsOf } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formatPhone } from "@/lib/phone";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSession } from "@/lib/session";
import type { Organization, Paginated, Producer, WorkspaceContext } from "@/lib/types";
import { colors, radius, shadow } from "@/theme";

/** Producteurs de l'espace : registre (lecture), recherche, appel direct. */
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
      data={canView ? items : []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={loading && items.length > 0} onRefresh={() => load()} tintColor={colors.forest} />}
      onEndReached={more}
      onEndReachedThreshold={0.4}
      ItemSeparatorComponent={() => <View style={{ height: layout.columns > 1 ? 12 : 8 }} />}
      ListHeaderComponentStyle={{ marginBottom: 14 }}
      renderItem={({ item: p }) => (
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
              <T style={{ fontSize: 16, fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>
                {p.first_name} {p.last_name}
              </T>
              {p.sms_consent ? <MessageSquareText size={15} color={colors.leaf} strokeWidth={2.2} accessibilityLabel="Accepte les SMS" /> : null}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
              <MapPin size={13} color={colors.muted} />
              <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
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
              <Phone size={18} color={colors.forest} />
            </Pressable>
          ) : null}
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
      )}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={colors.forest} style={{ marginTop: 24 }} />
        ) : canView && !error ? (
          <View style={styles.empty}>
            <UsersRound size={28} color={colors.forest} />
            <T style={{ fontSize: 16, fontWeight: "700", marginTop: 10 }}>
              {query ? `Aucun résultat pour « ${query} »` : "Aucun producteur pour le moment"}
            </T>
            {!query ? (
              <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
                Touchez le bouton or en haut pour enrôler le premier.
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
  row: {
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    ...shadow.card,
  },
  call: {
    width: 42,
    height: 42,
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
