import { Redirect, useRouter } from "expo-router";
import { CloudOff, Fingerprint, LocateFixed, Navigation, RefreshCw, ScanLine, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelShape } from "@/components/parcel-shape";
import { ParcelSvgMap } from "@/components/parcel-svg-map";
import { SpaceHeader } from "@/components/space-header";
import { Alert, Button, Input, StatusPill, T } from "@/components/ui";
import { matchesParcel } from "@/lib/agroid";
import { distanceM, formatArea, formatDistance } from "@/lib/geo";
import { TYPE_LABELS, roleLabel } from "@/lib/labels";
import { useOnline } from "@/lib/network";
import { PARCEL_STATUS_LABELS, STATUS_TONES } from "@/lib/parcel-labels";
import { type CachedParcel, freshness } from "@/lib/parcel-cache";
import { usePosition } from "@/lib/position";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, radius, shadow } from "@/theme";

/**
 * Onglet Parcelles : la carte des parcelles de l'espace puis leur liste, consultables hors ligne.
 * Copie locale affichée d'abord, puis mise à jour si le réseau le permet.
 */
export default function ParcelsHome() {
  const { status, me, workspace } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const { fix, error: positionError, locate } = usePosition();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CachedParcel | null>(null);
  const { org, canView, snapshot, syncing, error, sync, now } = useSpaceData();
  const layout = useLayout();
  // Tablette et ordinateur : liste et carte côte à côte.
  const split = layout.rail;

  const parcels = useMemo(() => {
    const all = snapshot?.parcels ?? [];
    const found = all.filter((p) => matchesParcel(query, p));
    if (!fix) return found;
    return [...found].sort(
      (a, b) =>
        (a.centroid ? distanceM(fix.position, a.centroid) : Infinity) -
        (b.centroid ? distanceM(fix.position, b.centroid) : Infinity),
    );
  }, [snapshot, query, fix]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const scopeName = org?.short_name || org?.name || membership?.organization_name || snapshot?.label || "…";

  const hasParcels = Boolean(canView && snapshot && snapshot.parcels.length > 0);

  // La carte : toujours visible ; la parcelle touchée s'affiche en carte flottante.
  const mapPanel = (
    <ParcelSvgMap
      parcels={parcels}
      selectedId={selected?.id}
      onSelect={setSelected}
      position={fix?.position ?? null}
      height={split ? 560 : 280}
      radius={22}
    >
      {selected ? (
        <View style={styles.mapCard}>
          <ParcelRow parcel={selected} fix={fix?.position ?? null} onPress={() => router.push(`/parcelles/${selected.id}`)} floating />
        </View>
      ) : (
        <View style={styles.mapHint} pointerEvents="none">
          <T style={{ color: "#fff", fontSize: 12.5 }}>Touchez une parcelle · carte disponible hors ligne</T>
        </View>
      )}
    </ParcelSvgMap>
  );

  const header = (
    <View>
      <SpaceHeader
        scopeName={scopeName}
        title="Parcelles"
        subtitle={
          snapshot
            ? `${snapshot.parcels.length} parcelle${snapshot.parcels.length > 1 ? "s" : ""} · à jour ${freshness(snapshot.synced_at, now)}`
            : syncing
              ? "Chargement des parcelles…"
              : membership
                ? `${org ? `${TYPE_LABELS[org.organization_type] ?? ""} · ` : ""}${roleLabel(membership.roles)}`
                : "Données gardées sur ce téléphone"
        }
      />
      <View style={[pageColumn, { paddingHorizontal: split ? 24 : 16, paddingTop: 12, gap: 10 }]}>
        {!online ? (
          <View style={styles.fresh}>
            <CloudOff size={15} color={colors.warning} />
            <T style={{ flex: 1, fontSize: 13, color: colors.warning }}>Hors ligne : copie gardée sur ce téléphone.</T>
          </View>
        ) : null}
        {error ? <Alert tone={snapshot ? "info" : "danger"}>{error}</Alert> : null}
        {snapshot?.truncated ? (
          <Alert tone="info">Seules 1 000 parcelles sont gardées hors ligne ; utilisez la recherche en ligne pour les autres.</Alert>
        ) : null}
        {canView === false ? <Alert tone="info">Les parcelles ne sont pas accessibles avec votre rôle.</Alert> : null}

        {hasParcels ? (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Input
                  icon={<Search size={18} color={colors.muted} />}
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
                      <Pressable onPress={() => setQuery("")} accessibilityLabel="Effacer" hitSlop={8} style={{ paddingHorizontal: 12 }}>
                        <X size={18} color={colors.muted} />
                      </Pressable>
                    ) : undefined
                  }
                />
              </View>
              <Pressable onPress={() => router.push("/scanner")} accessibilityRole="button" accessibilityLabel="Scanner un AgroID" style={styles.square}>
                <ScanLine size={20} color={colors.ink} />
              </Pressable>
              <Pressable onPress={locate} accessibilityRole="button" accessibilityLabel="Trier par distance depuis ma position" style={styles.square}>
                <LocateFixed size={20} color={fix ? "#2F6FDB" : colors.ink} />
              </Pressable>
            </View>
            {positionError ? <T style={{ fontSize: 12, color: colors.muted }}>{positionError}</T> : null}
            {split ? null : mapPanel}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4, marginTop: 6 }}>
              <T style={{ fontSize: 15, fontWeight: "600" }} accessibilityRole="header">
                {query ? `${parcels.length} résultat${parcels.length > 1 ? "s" : ""}` : fix ? "Les plus proches" : "Toutes les parcelles"}
              </T>
              <Pressable onPress={() => void sync()} disabled={syncing || !online} accessibilityRole="button" accessibilityLabel="Mettre à jour" hitSlop={8}>
                {syncing ? (
                  <ActivityIndicator size="small" color={colors.forest} />
                ) : (
                  <RefreshCw size={17} color={online ? colors.forest : colors.lineStrong} />
                )}
              </Pressable>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );

  const listMode = hasParcels;

  const list = (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.surface }}
      data={listMode ? parcels : []}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={split ? undefined : header}
      ListHeaderComponentStyle={{ marginBottom: 12 }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={syncing && Boolean(snapshot)} onRefresh={() => void sync()} tintColor={colors.forest} />}
      renderItem={({ item, index }) => (
        <View
          style={[
            styles.groupItem,
            { marginHorizontal: split ? 0 : 16 },
            index === 0 && styles.groupFirst,
            index === parcels.length - 1 && styles.groupLast,
            index > 0 && { borderTopWidth: 1, borderTopColor: colors.subtle },
          ]}
        >
          <ParcelRow parcel={item} fix={fix?.position ?? null} onPress={() => router.push(`/parcelles/${item.id}`)} />
        </View>
      )}
      ListEmptyComponent={
        <>
          {!canView ? null : syncing && !snapshot ? (
          <ActivityIndicator color={colors.forest} style={{ marginTop: 24 }} />
        ) : snapshot && snapshot.parcels.length > 0 ? (
          <View style={styles.empty}>
            <T style={{ fontSize: 16, fontWeight: "600" }}>Aucune parcelle pour « {query} »</T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
              Vérifiez l&apos;AgroID : O et 0, I et 1 sont acceptés indifféremment.
            </T>
          </View>
        ) : snapshot ? (
          <View style={styles.empty}>
            <Fingerprint size={28} color={colors.forest} />
            <T style={{ fontSize: 16, fontWeight: "600", marginTop: 10 }}>Aucune parcelle pour le moment</T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 4 }}>
              Enrôlez la première avec le bouton + en bas de l&apos;écran.
            </T>
          </View>
        ) : !online ? (
          <View style={{ marginHorizontal: 16, gap: 10 }}>
            <Alert tone="info">Connectez-vous une première fois avec du réseau pour garder les parcelles sur ce téléphone.</Alert>
            <Button label="Réessayer" variant="secondary" onPress={() => void sync()} />
          </View>
        ) : null}
        </>
      }
    />
  );

  if (!split) return list;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {header}
      <View style={[pageColumn, { flex: 1, flexDirection: "row", gap: 20, paddingHorizontal: 24, paddingTop: 16 }]}>
        <View style={{ width: layout.kind === "desktop" ? 460 : 380 }}>{list}</View>
        <View style={{ flex: 1, paddingBottom: 24 }}>{hasParcels ? mapPanel : null}</View>
      </View>
    </View>
  );
}

function ParcelRow({ parcel: p, fix, onPress, floating }: { parcel: CachedParcel; fix: [number, number] | null; onPress: () => void; floating?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.agroid ?? "Brouillon"} ${p.local_name}`}
      style={({ pressed }) => [styles.row, floating && styles.rowFloating, pressed && { backgroundColor: colors.surface }]}
    >
      <ParcelShape geometry={p.geometry} size={44} radius={11} />
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontSize: 15, fontWeight: "500" }} numberOfLines={1}>
          {p.local_name || "Parcelle sans nom"}
        </T>
        <T mono style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
          {p.agroid ?? "AgroID en attente"}
        </T>
        {p.area_m2 || p.operator_name || (fix && p.centroid) ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <T style={{ fontSize: 12.5, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
              {[formatArea(p.area_m2), p.operator_name].filter(Boolean).join(" · ")}
            </T>
            {fix && p.centroid ? (
              <View style={styles.near}>
                <Navigation size={10} color="#2F6FDB" />
                <T style={{ fontSize: 11.5, fontWeight: "600", color: "#2F6FDB" }}>{formatDistance(distanceM(fix, p.centroid))}</T>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <StatusPill tone={STATUS_TONES[p.status] ?? "neutral"} label={PARCEL_STATUS_LABELS[p.status] ?? p.status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fresh: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
  square: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  mapCard: { position: "absolute", left: 10, right: 10, bottom: 10 },
  mapHint: {
    position: "absolute",
    left: 12,
    bottom: 12,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    justifyContent: "center",
    backgroundColor: "rgba(13,42,27,0.6)",
  },
  groupItem: { backgroundColor: colors.canvas, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.line },
  groupFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: "hidden" },
  groupLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 14, minHeight: 64, backgroundColor: colors.canvas },
  rowFloating: { borderRadius: 16, ...shadow.float },
  near: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#EAF1FC", borderRadius: 999, paddingHorizontal: 7, height: 20 },
  empty: {
    marginHorizontal: 16,
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    ...shadow.card,
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
});
