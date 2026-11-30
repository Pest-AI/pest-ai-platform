import { Redirect, useFocusEffect, useRouter } from "expo-router";
import {
  ArrowRight,
  ChevronRight,
  CloudUpload,
  Fingerprint,
  FlaskConical,
  Layers,
  Map as MapIcon,
  MapPin,
  ScanLine,
  Droplets,
  UserPlus,
  Users,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelShape } from "@/components/parcel-shape";
import { SpaceHeader } from "@/components/space-header";
import { SyncStrip } from "@/components/sync-strip";
import { Alert, T } from "@/components/ui";
import { type DraftMeta, loadDraft } from "@/lib/enrolment-draft";
import type { MultiPolygon } from "@/lib/geo";
import type { PickedProducer } from "@/lib/field-data";
import { roleLabel } from "@/lib/labels";
import { cachedOnly } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { freshness } from "@/lib/parcel-cache";
import { useSession } from "@/lib/session";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow } from "@/theme";

const STEPS = [
  { label: "Producteur", Icon: Users },
  { label: "Contour", Icon: MapPin },
  { label: "Foncier", Icon: Layers },
  { label: "Sol et eau", Icon: Droplets },
  { label: "Mesures", Icon: FlaskConical },
  { label: "AgroID", Icon: Fingerprint },
];

/** Accueil de l'app terrain : enrôler, reprendre un brouillon, raccourcis, état de l'espace. */
export default function Home() {
  const { status, me, workspace } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { org, canView, canCreate, snapshot, syncing, error, sync, now, permissions } = useSpaceData();
  const { ops } = useOutbox();
  const layout = useLayout();
  const [draft, setDraft] = useState<DraftMeta | null>(null);
  const [producerCount, setProducerCount] = useState<number | null>(null);

  // Brouillon et copies relus à chaque retour sur l'accueil.
  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void loadDraft(workspace).then((d) => setDraft(d?.meta ?? null));
      void cachedOnly<PickedProducer[]>("producers:all", { workspace }).then((p) => setProducerCount(p ? p.length : null));
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const scopeName = org?.short_name || org?.name || membership?.organization_name || snapshot?.label || "…";
  const personal = workspace === "personal";
  const mine = ops.filter((o) => o.workspace === workspace);
  const waiting = mine.filter((o) => o.status === "pending").length;
  const recent = mine
    .filter((o) => o.entity_type === "parcel")
    .slice(-4)
    .reverse();
  const canAddProducer = permissions.includes("producers.create");

  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const byId = new Map((snapshot?.parcels ?? []).map((p) => [p.id, p]));
  const column = (main: boolean) => ({ flex: layout.rail ? (main ? 1.35 : 1) : undefined, width: layout.rail ? undefined : ("100%" as const), gap: 22 });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <SpaceHeader
        dark
        overlap={44}
        scopeName={scopeName}
        title={me?.first_name ? `Bonjour ${me.first_name}` : "Bonjour"}
        subtitle={`${membership ? roleLabel(membership.roles) : "Espace personnel"} · ${today}`}
      />

      <View style={[pageColumn, { paddingHorizontal: layout.rail ? 48 : 18, gap: 22, marginTop: -44 }]}>
        <View style={styles.stats}>
          <Stat label="Parcelles" value={snapshot ? String(snapshot.parcels.length) : "—"} onPress={() => router.replace("/parcelles")} />
          {personal ? null : (
            <>
              <View style={styles.statSep} />
              <Stat label="Producteurs" value={producerCount === null ? "—" : String(producerCount)} onPress={() => router.replace("/producteurs")} />
            </>
          )}
          <View style={styles.statSep} />
          <Stat label="À envoyer" value={String(waiting)} tone={waiting ? "warning" : undefined} onPress={() => router.replace("/envois")} />
        </View>

        <SyncStrip workspace={workspace} />

        <View style={{ flexDirection: layout.rail ? "row" : "column", gap: 22, alignItems: "flex-start" }}>
          <View style={column(true)}>
            {canCreate ? (
              <View style={styles.enrol}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <T style={styles.enrolTitle}>{draft ? "Reprendre l'enrôlement" : "Enrôler une parcelle"}</T>
                    <T style={styles.enrolText}>
                      {draft
                        ? `${draft.label || "Parcelle"} · étape ${draft.step + 1} sur ${STEPS.length} · ${freshness(draft.saved_at, now)}`
                        : "Six étapes guidées, avec ou sans réseau, jusqu'à l'AgroID."}
                    </T>
                  </View>
                  <View style={styles.enrolBadge}>
                    <Fingerprint size={26} color={colors.gold} />
                  </View>
                </View>
                <View style={styles.path} accessibilityLabel={draft ? `Étape ${draft.step + 1} sur ${STEPS.length}` : undefined}>
                  {STEPS.map(({ label, Icon }, i) => {
                    const done = draft ? i < draft.step : false;
                    const current = draft ? i === draft.step : i === 0;
                    return (
                      <View key={label} style={styles.pathStep}>
                        <View style={[styles.pathDot, done && styles.pathDone, current && styles.pathCurrent]}>
                          <Icon size={16} color={current ? colors.gold : colors.deep} strokeWidth={2.2} />
                        </View>
                        <T style={[styles.pathLabel, current && { fontWeight: "800" }]} numberOfLines={1} adjustsFontSizeToFit>
                          {label}
                        </T>
                      </View>
                    );
                  })}
                </View>
                <Pressable
                  onPress={() => router.push("/parcelles/nouvelle")}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.enrolButton, pressed && { transform: [{ scale: 0.98 }] }]}
                >
                  <T style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>{draft ? "Continuer" : "Commencer"}</T>
                  <View style={styles.enrolArrow}>
                    <ArrowRight size={18} color={colors.deep} strokeWidth={2.6} />
                  </View>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.actions}>
              {canAddProducer && !personal ? <Action Icon={UserPlus} label="Producteur" onPress={() => router.push("/producteurs/nouveau")} /> : null}
              {canView ? <Action Icon={ScanLine} label="Scanner" onPress={() => router.push("/scanner")} /> : null}
              {canView ? <Action Icon={MapIcon} label="Carte" onPress={() => router.replace("/parcelles")} /> : null}
              <Action Icon={CloudUpload} label="Envois" onPress={() => router.replace("/envois")} badge={waiting} />
            </View>
          </View>

          <View style={column(false)}>
            <View style={{ gap: 12 }}>
              <View style={styles.sectionRow}>
                <T style={styles.section}>{recent.length ? "Derniers enrôlements" : "Parcelles de l'espace"}</T>
                {canView ? (
                  <Pressable onPress={() => router.replace("/parcelles")} accessibilityRole="link" hitSlop={8}>
                    <T style={styles.link}>Tout voir</T>
                  </Pressable>
                ) : null}
              </View>
              {recent.length ? (
                <View style={styles.list}>
                  {recent.map((o, i) => {
                    const r = (o.result ?? {}) as { id?: string; agroid?: string };
                    const sent = o.status === "applied" && r.id;
                    const cached = r.id ? byId.get(r.id) : undefined;
                    const geometry = (cached?.geometry ?? (o.payload.geometry as MultiPolygon | undefined)) ?? null;
                    return (
                      <Pressable
                        key={o.id}
                        onPress={() => (sent ? router.push(`/parcelles/${r.id}`) : router.replace("/envois"))}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { backgroundColor: colors.surface }]}
                      >
                        <ParcelShape geometry={geometry?.type === "MultiPolygon" ? geometry : null} size={52} />
                        <View style={{ flex: 1, gap: 3 }}>
                          <T style={{ fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
                            {cached?.local_name || o.label}
                          </T>
                          {sent && r.agroid ? (
                            <T mono style={{ fontSize: 12.5, color: colors.forest }}>
                              {r.agroid}
                            </T>
                          ) : (
                            <T style={{ fontSize: 13, fontWeight: "700", color: o.status === "pending" ? colors.warning : colors.danger }}>
                              {o.status === "pending" ? "En attente d'envoi" : "À reprendre"}
                            </T>
                          )}
                        </View>
                        <ChevronRight size={18} color={colors.lineStrong} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : snapshot?.parcels.length ? (
                <View style={styles.list}>
                  {snapshot.parcels.slice(0, 5).map((p, i) => (
                    <Pressable
                      key={p.id}
                      onPress={() => router.push(`/parcelles/${p.id}`)}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { backgroundColor: colors.surface }]}
                    >
                      <ParcelShape geometry={p.geometry} size={52} />
                      <View style={{ flex: 1, gap: 3 }}>
                        <T style={{ fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
                          {p.local_name || "Parcelle sans nom"}
                        </T>
                        <T mono style={{ fontSize: 12.5, color: colors.forest }}>
                          {p.agroid ?? "AgroID en attente"}
                        </T>
                      </View>
                      <ChevronRight size={18} color={colors.lineStrong} />
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={styles.empty}>
                  <ParcelShape geometry={null} size={44} />
                  <T style={{ flex: 1, color: colors.muted, lineHeight: 20 }}>Les parcelles enrôlées depuis ce téléphone apparaîtront ici.</T>
                </View>
              )}
            </View>
          </View>
        </View>
        {error && !snapshot ? <Alert tone="info">{error}</Alert> : null}
      </View>
    </ScrollView>
  );
}

function Stat({ label, value, onPress, tone }: { label: string; value: string; onPress: () => void; tone?: "warning" }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} : ${value}`} style={({ pressed }) => [styles.stat, pressed && { opacity: 0.7 }]}>
      <T mono style={{ fontSize: 26, color: tone ? colors.goldDeep : colors.deep, letterSpacing: -0.5 }}>
        {value}
      </T>
      <T style={{ fontSize: 13, fontWeight: "600", color: colors.muted }}>{label}</T>
    </Pressable>
  );
}

function Action({ Icon, label, onPress, badge }: { Icon: typeof UserPlus; label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.96 }] }]}>
      <View style={styles.actionIcon}>
        <Icon size={24} color={colors.forest} strokeWidth={2.1} />
        {badge ? (
          <View style={styles.actionBadge}>
            <T style={{ fontSize: 11, fontWeight: "800", color: colors.deep }}>{badge > 99 ? "99+" : badge}</T>
          </View>
        ) : null}
      </View>
      <T style={{ fontWeight: "700", fontSize: 13, color: colors.ink }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", alignItems: "center", backgroundColor: colors.canvas, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 8, ...shadow.float },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statSep: { width: 1, height: 36, backgroundColor: colors.line },
  enrol: { backgroundColor: colors.gold, borderRadius: 26, padding: 20, gap: 18, ...shadow.card },
  enrolTitle: { color: colors.deep, fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  enrolText: { color: "#4A3A06", fontSize: 14.5, fontWeight: "600", lineHeight: 20 },
  enrolBadge: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  path: { flexDirection: "row" },
  pathStep: { flex: 1, alignItems: "center", gap: 6 },
  pathDot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(13,42,27,0.1)" },
  pathDone: { backgroundColor: "rgba(13,42,27,0.28)" },
  pathCurrent: { backgroundColor: colors.deep },
  pathLabel: { color: colors.deep, fontSize: 11, fontWeight: "600" },
  enrolButton: {
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.deep,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: 8,
  },
  enrolArrow: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  action: { flex: 1, alignItems: "center", gap: 8 },
  actionIcon: { width: 62, height: 62, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  actionBadge: { position: "absolute", top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.surface },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  section: { fontSize: 19, fontWeight: "800", color: colors.ink, letterSpacing: -0.2 },
  link: { fontSize: 14, fontWeight: "700", color: colors.forest },
  list: { backgroundColor: colors.canvas, borderRadius: 22, paddingHorizontal: 6, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 10, borderRadius: 16 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line, borderRadius: 0 },
  empty: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.canvas, borderRadius: 22, padding: 16, ...shadow.card },
});
