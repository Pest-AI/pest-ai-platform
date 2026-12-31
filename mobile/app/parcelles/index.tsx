import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import {
  ChevronRight,
  CloudOff,
  Fingerprint,
  Layers,
  List,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  ScanLine,
  Search,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Pill, RoundButton } from "@/components/agent-ui";
import { ParcelMap } from "@/components/parcel-map";
import { ParcelShape } from "@/components/parcel-shape";
import { Alert, Button, Input, T } from "@/components/ui";
import { matchesParcel } from "@/lib/agroid";
import { type MultiPolygon, distanceM, formatArea, formatDistance } from "@/lib/geo";
import { pageColumn, useLayout } from "@/lib/layout";
import { type BaseLayer, MAP_FILTERS, type MapFilter, TOUR_FILTERS, type TourFilter, countByFilter, directionsUrl, filterParcels } from "@/lib/map";
import { isAlert } from "@/components/priority-kind";
import { useTodayRound } from "@/lib/use-round";
import { useOnline } from "@/lib/network";
import { type CachedParcel, freshness } from "@/lib/parcel-cache";
import { PARCEL_STATUS_LABELS, STATUS_COLORS, STATUS_TONES } from "@/lib/parcel-labels";
import { usePosition } from "@/lib/position";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, radius, shadow } from "@/theme";

/**
 * Carte des parcelles (lot 19B, maquette « Carte des parcelles ») : vraie carte (plan ou
 * satellite) avec un repère par parcelle, filtres, recherche, « Ma position » et fiche en bas.
 * La liste reste à un toucher. Copie locale affichée d'abord, hors ligne compris.
 */
export default function ParcelsHome() {
  const { status, me, workspace } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const { fix, error: positionError, locate } = usePosition();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"liste" | "carte">("carte");
  const [filter, setFilter] = useState<MapFilter | TourFilter>("all");
  const chose = useRef(false);
  const [base, setBase] = useState<BaseLayer>("plan");
  const [selected, setSelected] = useState<CachedParcel | null>(null);
  const { org, canView, snapshot, syncing, error, sync, now } = useSpaceData();
  const layout = useLayout();
  const split = layout.rail;

  const all = snapshot?.parcels ?? [];
  // Couches de la tournée du jour (V2) : à visiter (dans l'ordre), alertes, faites aujourd'hui.
  const { rows, round, visited } = useTodayRound(workspace);
  const tourIds = useMemo(() => round.todo.map((r) => r.parcel?.id).filter(Boolean) as string[], [round]);
  const alertIds = useMemo(() => new Set((rows ?? []).filter(isAlert).map((r) => r.parcel?.id).filter(Boolean) as string[]), [rows]);
  const tourSets = useMemo(
    () => ({ tour: new Set(tourIds), alerts: alertIds, done: visited.parcels }) as Record<TourFilter, Set<string>>,
    [tourIds, alertIds, visited],
  );
  // Ouverture : la couche « À visiter » s'il y a une tournée (tant que l'agent n'a rien choisi).
  useEffect(() => {
    if (!chose.current && tourIds.length) setFilter("tour");
  }, [tourIds.length]);
  const isTour = (f: string): f is TourFilter => TOUR_FILTERS.some((t) => t.key === f);
  const counts = useMemo(() => {
    const visible = all.filter((p) => matchesParcel(query, p));
    const out = countByFilter(visible) as Record<MapFilter | TourFilter, number>;
    for (const t of TOUR_FILTERS) out[t.key] = visible.filter((p) => tourSets[t.key].has(p.id)).length;
    return out;
  }, [all, query, tourSets]);
  const labels = useMemo(() => {
    const out: Record<string, { text: string; color: string }> = {};
    if (filter === "tour") tourIds.forEach((id, i) => (out[id] = { text: String(round.done + 1 + i), color: alertIds.has(id) ? colors.danger : colors.forest }));
    if (filter === "alerts") alertIds.forEach((id) => (out[id] = { text: "!", color: colors.danger }));
    if (filter === "done") visited.parcels.forEach((id) => (out[id] = { text: "✓", color: colors.leaf }));
    return out;
  }, [filter, tourIds, alertIds, visited, round.done]);
  const parcels = useMemo(() => {
    if (isTour(filter)) {
      const found = all.filter((p) => tourSets[filter].has(p.id) && matchesParcel(query, p));
      // « À visiter » : dans l'ordre de passage de la tournée.
      return filter === "tour" ? found.sort((a, b) => tourIds.indexOf(a.id) - tourIds.indexOf(b.id)) : found;
    }
    const found = filterParcels(all, filter).filter((p) => matchesParcel(query, p));
    if (!fix) return found;
    return [...found].sort(
      (a, b) =>
        (a.centroid ? distanceM(fix.position, a.centroid) : Infinity) - (b.centroid ? distanceM(fix.position, b.centroid) : Infinity),
    );
  }, [all, query, filter, fix, tourSets, tourIds]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const scopeName = org?.short_name || org?.name || membership?.organization_name || snapshot?.label || "";
  const hasParcels = Boolean(canView && snapshot && snapshot.parcels.length > 0);
  const fitKey = `${filter}|${query}`;
  const open = (p: CachedParcel) => router.push(`/parcelles/${p.id}`);

  const search = (
    <Input
      icon={<Search size={20} color={colors.muted} />}
      placeholder="AgroID, parcelle ou exploitant"
      value={query}
      onChangeText={(t) => {
        setQuery(t);
        setSelected(null);
      }}
      accessibilityLabel="Rechercher une parcelle"
      autoCapitalize="characters"
      autoCorrect={false}
      returnKeyType="search"
      end={
        query ? (
          <Pressable onPress={() => setQuery("")} accessibilityLabel="Effacer" hitSlop={8} style={{ paddingHorizontal: 14 }}>
            <X size={18} color={colors.muted} />
          </Pressable>
        ) : undefined
      }
    />
  );

  const pick = (f: MapFilter | TourFilter) => {
    chose.current = true;
    setFilter(f);
    setSelected(null);
  };
  const chips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16, alignItems: "center" }}>
      {TOUR_FILTERS.map((f) => {
        const on = filter === f.key;
        const tint = f.key === "alerts" ? colors.danger : f.key === "done" ? colors.leaf : colors.forest;
        return (
          <Pressable
            key={f.key}
            onPress={() => pick(f.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${f.label} : ${counts[f.key]}`}
            style={[styles.chip, on && { backgroundColor: tint, borderColor: tint }]}
          >
            <T style={{ fontSize: 14, fontWeight: "600", color: on ? "#fff" : tint }}>{f.label}</T>
            <T style={{ fontSize: 14, fontWeight: "600", color: on ? "rgba(255,255,255,0.8)" : colors.muted }}>{counts[f.key]}</T>
          </Pressable>
        );
      })}
      <View style={{ width: 1, height: 24, backgroundColor: colors.lineStrong, marginHorizontal: 2 }} />
      {MAP_FILTERS.map((f) => {
        const on = filter === f.key;
        const dot = f.statuses ? STATUS_COLORS[f.statuses[0]] : null;
        return (
          <Pressable
            key={f.key}
            onPress={() => pick(f.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${f.label} : ${counts[f.key]}`}
            style={[styles.chip, on && styles.chipOn]}
          >
            {dot ? <View style={[styles.chipDot, { backgroundColor: dot }]} /> : null}
            <T style={{ fontSize: 14, fontWeight: "600", color: on ? "#fff" : colors.ink }}>{f.label}</T>
            <T style={{ fontSize: 14, fontWeight: "600", color: on ? "rgba(255,255,255,0.7)" : colors.muted }}>{counts[f.key]}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const freshLine = (
    <View style={styles.fresh}>
      {online ? <RefreshCw size={15} color={colors.muted} /> : <CloudOff size={15} color={colors.warning} />}
      <T style={{ flex: 1, fontSize: 13, fontWeight: "700", color: online ? colors.muted : colors.warning }} numberOfLines={1}>
        {snapshot
          ? `${snapshot.parcels.length} parcelle${snapshot.parcels.length > 1 ? "s" : ""} · ${freshness(snapshot.synced_at, now)}${online ? "" : " · hors ligne"}`
          : syncing
            ? "Chargement des parcelles…"
            : "Pas encore de parcelles sur ce téléphone"}
      </T>
      <Pressable onPress={() => void sync()} disabled={syncing || !online} accessibilityRole="button" accessibilityLabel="Mettre à jour" hitSlop={8}>
        {syncing ? (
          <ActivityIndicator size="small" color={colors.forest} />
        ) : (
          <T style={{ fontSize: 13, fontWeight: "700", color: online ? colors.forest : colors.lineStrong }}>Mettre à jour</T>
        )}
      </Pressable>
    </View>
  );

  const alerts = (
    <>
      {error ? <Alert tone={snapshot ? "info" : "danger"}>{error}</Alert> : null}
      {snapshot?.truncated ? <Alert tone="info">Seules 1 000 parcelles sont gardées hors ligne ; utilisez la recherche pour les autres.</Alert> : null}
      {canView === false ? <Alert tone="info">Les parcelles ne sont pas accessibles avec votre rôle.</Alert> : null}
      {positionError ? <Alert tone="info">{positionError}</Alert> : null}
    </>
  );

  // ── Carte plein écran (téléphone) ──────────────────────────────────────────
  if (view === "carte" && !split && hasParcels) {
    return (
      <View style={{ flex: 1, backgroundColor: "#E6EDD9" }}>
        <ParcelMap
          parcels={parcels}
          selectedId={selected?.id}
          onSelect={setSelected}
          position={fix?.position ?? null}
          accuracy={fix?.accuracy ?? null}
          base={base}
          fitKey={fitKey}
          labels={labels}
        />
        <View style={[styles.mapTop, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={[{ flex: 1 }, styles.floating]}>{search}</View>
            <FloatButton
              Icon={Layers}
              label={base === "plan" ? "Passer au satellite" : "Passer au plan"}
              active={base === "satellite"}
              onPress={() => setBase(base === "plan" ? "satellite" : "plan")}
            />
            <FloatButton Icon={List} label="Voir la liste" onPress={() => setView("liste")} />
          </View>
          <View style={{ marginTop: 10 }}>{chips}</View>
          {error || positionError ? <View style={{ marginTop: 10, gap: 8 }}>{alerts}</View> : null}
        </View>

        <View style={styles.mapBottom} pointerEvents="box-none">
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginBottom: 10 }} pointerEvents="box-none">
            <FloatButton Icon={ScanLine} label="Scanner un AgroID" onPress={() => router.push("/scanner")} />
            <FloatButton Icon={LocateFixed} label="Ma position" onPress={locate} tint={fix ? colors.info : undefined} round />
          </View>
          {selected ? (
            <ParcelCard parcel={selected} fix={fix?.position ?? null} onOpen={() => open(selected)} onClose={() => setSelected(null)} />
          ) : (
            <View style={styles.floating}>{freshLine}</View>
          )}
        </View>
      </View>
    );
  }

  // ── Liste (téléphone) ou liste et carte côte à côte (tablette) ─────────────
  const header = (
    <View>
      <GreenBand bottom={44}>
        <View style={[pageColumn, { width: "100%" }]}>
          <BandTitle
            title="Parcelles"
            subtitle={scopeName || undefined}
            right={
              <View style={{ flexDirection: "row", gap: 8 }}>
                <RoundButton Icon={ScanLine} label="Scanner un AgroID" onPress={() => router.push("/scanner")} />
                <RoundButton Icon={LocateFixed} label="Trier par distance" onPress={locate} />
                {!split && hasParcels ? <RoundButton Icon={MapIcon} label="Voir la carte" gold onPress={() => setView("carte")} /> : null}
              </View>
            }
          />
        </View>
      </GreenBand>
      <View style={[pageColumn, { paddingHorizontal: split ? 24 : 20, marginTop: -26, gap: 12 }]}>
        {hasParcels ? <View style={styles.floating}>{search}</View> : null}
        {hasParcels ? chips : null}
        {freshLine}
        {alerts}
        {fix ? (
          <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>
            Triées de la plus proche à la plus éloignée (précision {Math.round(fix.accuracy)} m).
          </T>
        ) : null}
      </View>
    </View>
  );

  const list = (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.surface }}
      data={hasParcels ? parcels : []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={split ? undefined : header}
      ListHeaderComponentStyle={{ marginBottom: 12 }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={syncing && Boolean(snapshot)} onRefresh={() => void sync()} tintColor={colors.forest} />}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      renderItem={({ item }) => (
        <View style={{ marginHorizontal: split ? 0 : 20 }}>
          <ParcelRow parcel={item} fix={fix?.position ?? null} onPress={() => open(item)} />
        </View>
      )}
      ListEmptyComponent={
        !canView ? undefined : syncing && !snapshot ? (
          <ActivityIndicator color={colors.forest} style={{ marginTop: 24 }} />
        ) : snapshot && snapshot.parcels.length > 0 ? (
          <View style={styles.empty}>
            <T style={{ fontSize: 16, fontWeight: "700" }}>Aucune parcelle pour cette recherche</T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
              Vérifiez l&apos;AgroID : O et 0, I et 1 sont acceptés indifféremment.
            </T>
          </View>
        ) : snapshot ? (
          <View style={styles.empty}>
            <Fingerprint size={28} color={colors.forest} />
            <T style={{ fontSize: 16, fontWeight: "700", marginTop: 10 }}>Aucune parcelle pour le moment</T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
              Les parcelles enrôlées apparaissent ici et sur la carte.
            </T>
          </View>
        ) : !online ? (
          <View style={{ marginHorizontal: 20, gap: 10 }}>
            <Alert tone="info">Connectez-vous une première fois avec du réseau pour garder les parcelles sur ce téléphone.</Alert>
            <Button label="Réessayer" variant="secondary" onPress={() => void sync()} />
          </View>
        ) : undefined
      }
    />
  );

  if (!split) return list;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {header}
      <View style={[pageColumn, { flex: 1, flexDirection: "row", gap: 20, paddingHorizontal: 24, paddingTop: 16 }]}>
        <View style={{ width: layout.kind === "desktop" ? 460 : 380 }}>{list}</View>
        <View style={{ flex: 1, paddingBottom: 24, gap: 10 }}>
          {hasParcels ? (
            <>
              <View style={{ flex: 1, borderRadius: radius.xl, overflow: "hidden" }}>
                <ParcelMap
                  parcels={parcels}
                  selectedId={selected?.id}
                  onSelect={setSelected}
                  position={fix?.position ?? null}
                  accuracy={fix?.accuracy ?? null}
                  base={base}
                  fitKey={fitKey}
                  labels={labels}
                />
                <View style={{ position: "absolute", top: 12, right: 12 }}>
                  <FloatButton Icon={Layers} label={base === "plan" ? "Passer au satellite" : "Passer au plan"} active={base === "satellite"} onPress={() => setBase(base === "plan" ? "satellite" : "plan")} />
                </View>
              </View>
              {selected ? <ParcelCard parcel={selected} fix={fix?.position ?? null} onOpen={() => open(selected)} onClose={() => setSelected(null)} /> : null}
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function FloatButton({
  Icon,
  label,
  onPress,
  active,
  tint,
  round,
}: {
  Icon: typeof Layers;
  label: string;
  onPress: () => void;
  active?: boolean;
  tint?: string;
  round?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active ? { selected: true } : undefined}
      style={({ pressed }) => [styles.float, round && { borderRadius: 28 }, active && { backgroundColor: colors.forest }, pressed && { opacity: 0.85 }]}
    >
      <Icon size={24} color={active ? "#fff" : (tint ?? colors.forest)} strokeWidth={2} />
    </Pressable>
  );
}

/** Fiche en bas de la carte : la parcelle touchée, avec « Y aller » et « Ouvrir ». */
function ParcelCard({
  parcel: p,
  fix,
  onOpen,
  onClose,
}: {
  parcel: CachedParcel;
  fix: [number, number] | null;
  onOpen: () => void;
  onClose: () => void;
}) {
  const tone = STATUS_TONES[p.status] ?? "neutral";
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <ParcelShape geometry={(p.geometry as MultiPolygon | null) ?? null} size={52} radius={16} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 18, fontWeight: "700" }} numberOfLines={1}>
            {p.local_name || "Parcelle sans nom"}
          </T>
          <T style={{ fontSize: 14, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
            {p.operator_name || p.agroid || "AgroID en attente"}
          </T>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={10} style={styles.close}>
          <X size={18} color={colors.muted} />
        </Pressable>
      </View>
      <View style={styles.facts}>
        <Pill label={PARCEL_STATUS_LABELS[p.status] ?? p.status} tone={tone === "neutral" ? "neutral" : tone} />
        <T style={styles.fact}>{formatArea(p.area_m2)}</T>
        {p.agroid ? (
          <T mono style={[styles.fact, { fontWeight: "400" }]}>
            {p.agroid}
          </T>
        ) : null}
        {fix && p.centroid ? <T style={[styles.fact, { color: colors.info }]}>à {formatDistance(distanceM(fix, p.centroid))}</T> : null}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {p.centroid ? (
          <Pressable
            onPress={() => Linking.openURL(directionsUrl(p.centroid as [number, number]))}
            accessibilityRole="button"
            style={({ pressed }) => [styles.go, pressed && { opacity: 0.85 }]}
          >
            <Navigation size={20} color="#fff" />
            <T style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>Y aller</T>
          </Pressable>
        ) : null}
        <Pressable onPress={onOpen} accessibilityRole="button" style={({ pressed }) => [styles.openBtn, pressed && { opacity: 0.85 }]}>
          <T style={{ color: colors.forest, fontSize: 16, fontWeight: "700" }}>Ouvrir</T>
          <ChevronRight size={20} color={colors.forest} />
        </Pressable>
      </View>
    </View>
  );
}

function ParcelRow({ parcel: p, fix, onPress }: { parcel: CachedParcel; fix: [number, number] | null; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.agroid ?? "Brouillon"} ${p.local_name}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.subtle }]}
    >
      <ParcelShape geometry={(p.geometry as MultiPolygon | null) ?? null} size={60} radius={16} />
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
          {p.local_name || "Parcelle sans nom"}
        </T>
        <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
          {[p.operator_name, formatArea(p.area_m2)].filter(Boolean).join(" · ")}
        </T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
          <Pill label={PARCEL_STATUS_LABELS[p.status] ?? p.status} tone={STATUS_TONES[p.status] ?? "neutral"} />
          {fix && p.centroid ? <T style={{ fontSize: 13, fontWeight: "700", color: colors.info }}>à {formatDistance(distanceM(fix, p.centroid))}</T> : null}
        </View>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mapTop: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  mapBottom: { position: "absolute", left: 12, right: 12, bottom: 26 },
  floating: { borderRadius: radius.lg, shadowColor: colors.night, shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  float: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.night,
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  chip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    ...shadow.card,
  },
  chipOn: { backgroundColor: colors.night },
  chipDot: { width: 10, height: 10, borderRadius: 5 },
  fresh: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    height: 48,
  },
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radius.xl,
    padding: 16,
    gap: 12,
    shadowColor: colors.night,
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.subtle, alignItems: "center", justifyContent: "center" },
  facts: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  fact: { fontSize: 14, fontWeight: "700" },
  go: { flex: 1, height: 52, borderRadius: radius.lg, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  openBtn: { flex: 1, height: 52, borderRadius: radius.lg, backgroundColor: colors.brand50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    padding: 12,
    ...shadow.card,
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
