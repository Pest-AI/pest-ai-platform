import { Image } from "expo-image";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import {
  ArrowRight,
  ChevronRight,
  CloudUpload,
  Fingerprint,
  Leaf,
  LifeBuoy,
  ListChecks,
  Map as MapIcon,
  Route,
  ScanLine,
  UserPlus,
  Volume2,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AgentHome } from "@/components/agent-home";
import { PushCard } from "@/components/push-card";
import { SpaceHeader } from "@/components/space-header";
import { SyncStrip } from "@/components/sync-strip";
import { Alert, T } from "@/components/ui";
import { WeatherNow } from "@/components/weather-now";
import { type DraftMeta, loadDraft } from "@/lib/enrolment-draft";
import type { PickedProducer } from "@/lib/field-data";
import { roleLabel } from "@/lib/labels";
import { api } from "@/lib/client";
import { type Eligibility, anyAllowed } from "@/lib/eligibility";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { freshness } from "@/lib/parcel-cache";
import {
  type ByKind,
  badgeText,
  countOf,
  loadBadges,
  urgentOf,
} from "@/lib/badges";
import { todayIso, todo } from "@/lib/itinerary";
import { loadPack } from "@/lib/itinerary-data";
import { useSession } from "@/lib/session";
import { store } from "@/lib/storage";
import { pageColumn, useLayout } from "@/lib/layout";
import { useSpaceData } from "@/lib/space-data";
import { colors, radius, shadow } from "@/theme";

/** Étapes du brouillon d'enrôlement (lot 19F). */
const STEPS = ["Producteur", "Contour", "Foncier", "Sol et eau", "Cultures", "Récapitulatif"];

/** Accueil : l'agent a son nouvel accueil (lot 19) ; l'espace producteur garde le sien pour l'instant. */
export default function Home() {
  const { status, workspace } = useSession();
  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;
  return workspace === "personal" ? <PersonalHome /> : <AgentHome />;
}

/** Accueil de l'espace producteur (refait avec l'app producteur, après l'app agent). */
function PersonalHome() {
  const { status, me, workspace } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    org,
    canView,
    canCreate,
    snapshot,
    syncing,
    error,
    sync,
    now,
    permissions,
  } = useSpaceData();
  const { ops } = useOutbox();
  const layout = useLayout();
  const [draft, setDraft] = useState<DraftMeta | null>(null);
  const [producerCount, setProducerCount] = useState<number | null>(null);
  const [badges, setBadges] = useState<ByKind | null>(null);
  const [lateCycles, setLateCycles] = useState(0);
  const [elig, setElig] = useState<Eligibility | null>(null);

  // Brouillon et copies relus à chaque retour sur l'accueil.
  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void loadDraft(workspace).then((d) => setDraft(d?.meta ?? null));
      void cachedOnly<PickedProducer[]>("producers:all", { workspace }).then(
        (p) => setProducerCount(p ? p.length : null),
      );
      // Aide de terrain : fiches gardées sur le téléphone pour servir sans réseau.
      void cachedGet(api, "/api/v1/field-guide/", { workspace }).catch(
        () => undefined,
      );
      // Itinéraires des cycles en cours : cochés ensuite sans réseau ; pastille des retards.
      void loadPack(workspace)
        .then((r) =>
          setLateCycles(r.pack ? todo(r.pack, [], todayIso()).length : 0),
        )
        .catch(() => undefined);
      // Pastilles des raccourcis (lot 8) : nouveautés non lues par type.
      void loadBadges(api).then(setBadges);
      void cachedGet(api, "/api/v1/communes/", { workspace }).catch(
        () => undefined,
      );
      // Espace producteur (lot 7) : conseils du jour gardés pour une lecture sans réseau.
      if (workspace === "personal") {
        // Lot 9 : diagnostic ouvert seulement sur une culture en place, dans la limite.
        void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", {
          workspace,
        })
          .then((r) => setElig(r.data))
          .catch(() => undefined);
        void store.get("pestai:producer-lang").then((lang) =>
          cachedGet(api, "/api/v1/me/advice/", {
            workspace,
            query: { lang: lang === "wo" ? "wo" : "fr" },
          }).catch(() => undefined),
        );
      }
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const scopeName =
    org?.short_name ||
    org?.name ||
    membership?.organization_name ||
    snapshot?.label ||
    "…";
  const personal = workspace === "personal";
  const mine = ops.filter((o) => o.workspace === workspace);
  const waiting = mine.filter((o) => o.status === "pending").length;
  const recent = mine
    .filter((o) => o.entity_type === "parcel")
    .slice(-4)
    .reverse();
  const canAddProducer = permissions.includes("producers.create");
  const canFollowItinerary =
    permissions.includes("crop_cycles.manage") ||
    permissions.includes("personal.crop_cycles.manage");
  const canDiagnose =
    permissions.includes("diagnostics.request") ||
    permissions.includes("personal.diagnostics.request");
  const canSeeDiagnostics =
    canDiagnose ||
    permissions.includes("diagnostics.view") ||
    permissions.includes("personal.diagnostics.view");

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={() => void sync()}
          tintColor={colors.forest}
        />
      }
    >
      <SpaceHeader
        scopeName={scopeName}
        title={me?.first_name ? `Bonjour ${me.first_name}` : "Bonjour"}
        subtitle={
          membership
            ? roleLabel(membership.roles)
            : "Données gardées sur ce téléphone"
        }
      />

      <View style={[pageColumn, { padding: layout.rail ? 24 : 16, gap: 16 }]}>
        <SyncStrip workspace={workspace} />
        <PushCard personal={personal} />

        <View
          style={{
            flexDirection: layout.rail ? "row" : "column",
            gap: 16,
            alignItems: "flex-start",
          }}
        >
          <View
            style={{
              flex: layout.rail ? 1.4 : undefined,
              width: layout.rail ? undefined : "100%",
              gap: 16,
            }}
          >
            {personal ? <WeatherNow workspace={workspace} /> : null}
            {personal ? (
              <Pressable
                onPress={() => router.push("/conseils")}
                accessibilityRole="button"
                accessibilityLabel="Mes conseils du jour"
                style={({ pressed }) => [
                  styles.fary,
                  pressed && { transform: [{ scale: 0.99 }] },
                ]}
              >
                <Image
                  source={require("../assets/brand/fary.png")}
                  style={{ width: 92, height: 94 }}
                  contentFit="contain"
                />
                <View style={{ flex: 1, gap: 6 }}>
                  <T style={{ color: "#fff", fontSize: 21, fontWeight: "700" }}>
                    Mes conseils du jour
                  </T>
                  <T
                    style={{
                      color: "rgba(255,255,255,0.85)",
                      fontSize: 14,
                      lineHeight: 20,
                    }}
                  >
                    Travaux, météo, récolte. Fary vous les lit en wolof.
                  </T>
                  <View style={styles.faryGo}>
                    <Volume2 size={18} color={colors.forest} />
                    <T
                      style={{
                        color: colors.forest,
                        fontWeight: "700",
                        fontSize: 14,
                      }}
                    >
                      Écouter
                    </T>
                  </View>
                </View>
              </Pressable>
            ) : null}
            {canCreate && !personal ? (
              <Pressable
                onPress={() => router.push("/parcelles/nouvelle")}
                accessibilityRole="button"
                accessibilityLabel={
                  draft ? "Reprendre l'enrôlement" : "Enrôler une parcelle"
                }
                style={({ pressed }) => [
                  styles.hero,
                  pressed && { transform: [{ scale: 0.99 }] },
                ]}
              >
                <Image
                  source={require("../assets/brand/connexion-champ.jpg")}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View style={styles.heroShade} />
                <T style={styles.heroTitle}>
                  {draft ? "Reprendre l'enrôlement" : "Enrôler une parcelle"}
                </T>
                <T style={styles.heroText}>
                  {draft
                    ? `${draft.label || "Parcelle"} · enregistré ${freshness(draft.saved_at, now)}`
                    : "Du producteur à l'AgroID, en 7 étapes guidées. Le réseau n'est pas nécessaire."}
                </T>
                <View
                  style={styles.track}
                  accessibilityRole="progressbar"
                  accessibilityValue={{
                    min: 0,
                    max: STEPS.length,
                    now: draft ? draft.step : 0,
                  }}
                >
                  {STEPS.map((label, i) => (
                    <View
                      key={label}
                      style={[
                        styles.segment,
                        draft && i < draft.step && styles.segmentDone,
                        (draft ? i === draft.step : i === 0) &&
                          styles.segmentCurrent,
                      ]}
                    />
                  ))}
                </View>
                <View style={styles.heroFoot}>
                  <T style={styles.heroStep}>
                    {draft
                      ? `Étape ${draft.step + 1} sur ${STEPS.length} · ${STEPS[draft.step] ?? ""}`
                      : `Étape 1 · ${STEPS[0]}`}
                  </T>
                  <View style={styles.heroGo}>
                    <ArrowRight size={22} color={colors.forest} />
                  </View>
                </View>
              </Pressable>
            ) : null}

            {recent.length ? (
              <View style={{ gap: 10 }}>
                <T style={styles.section}>Dernières parcelles enrôlées</T>
                {recent.map((o) => {
                  const r = (o.result ?? {}) as {
                    id?: string;
                    agroid?: string;
                  };
                  const sent = o.status === "applied" && r.id;
                  return (
                    <Pressable
                      key={o.id}
                      onPress={() =>
                        sent
                          ? router.push(`/parcelles/${r.id}`)
                          : router.replace("/envois")
                      }
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.row,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <View style={styles.rowIcon}>
                        <Fingerprint size={20} color={colors.forest} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: "700" }} numberOfLines={1}>
                          {o.label}
                        </T>
                        {sent && r.agroid ? (
                          <T
                            mono
                            style={{ fontSize: 13, color: colors.forest }}
                          >
                            {r.agroid}
                          </T>
                        ) : (
                          <T
                            style={{
                              fontSize: 13,
                              color:
                                o.status === "pending"
                                  ? colors.warning
                                  : colors.danger,
                            }}
                          >
                            {o.status === "pending"
                              ? "En attente d'envoi"
                              : "À reprendre"}
                          </T>
                        )}
                      </View>
                      <ChevronRight size={18} color={colors.muted} />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <View
            style={{
              flex: layout.rail ? 1 : undefined,
              width: layout.rail ? undefined : "100%",
              gap: 20,
            }}
          >
            <View style={{ gap: 10 }}>
              <T style={styles.section}>Raccourcis</T>
              <View style={styles.grid}>
                {canAddProducer && !personal ? (
                  <Tile
                    Icon={UserPlus}
                    label="Nouveau producteur"
                    onPress={() => router.push("/producteurs/nouveau")}
                  />
                ) : null}
                {canDiagnose && personal && elig && !anyAllowed(elig) ? (
                  <Tile
                    Icon={Leaf}
                    label="Plante malade : mon agent"
                    onPress={() => router.push("/aide")}
                  />
                ) : canDiagnose ? (
                  <Tile
                    Icon={Leaf}
                    label="Plante malade"
                    onPress={() => router.push("/diagnostic/nouveau")}
                  />
                ) : null}
                {canSeeDiagnostics ? (
                  <Tile
                    Icon={ListChecks}
                    label="Mes diagnostics"
                    count={countOf(badges, ["diagnostic_answered"])}
                    onPress={() => router.push("/diagnostic")}
                  />
                ) : null}
                {!personal && permissions.includes("producers.view") ? (
                  <Tile
                    Icon={LifeBuoy}
                    label="Demandes d'aide"
                    count={countOf(badges, ["help_request"])}
                    urgent={urgentOf(badges, ["help_request"])}
                    onPress={() => router.push("/demandes")}
                  />
                ) : null}
                {personal ? (
                  <Tile
                    Icon={LifeBuoy}
                    label="Mon agent, aide"
                    count={countOf(badges, ["help_reply"])}
                    onPress={() => router.push("/aide")}
                  />
                ) : null}
                {canFollowItinerary && !personal ? (
                  <Tile
                    Icon={Route}
                    label="Itinéraires"
                    count={lateCycles}
                    onPress={() => router.push("/itineraire")}
                  />
                ) : null}
                {canView && !personal ? (
                  <Tile
                    Icon={ScanLine}
                    label="Scanner AgroID"
                    onPress={() => router.push("/scanner")}
                  />
                ) : null}
                {canView ? (
                  <Tile
                    Icon={MapIcon}
                    label="Carte"
                    onPress={() => router.replace("/parcelles")}
                  />
                ) : null}
                <Tile
                  Icon={CloudUpload}
                  label="Envois"
                  count={waiting}
                  onPress={() => router.replace("/envois")}
                />
              </View>
            </View>

            <View style={{ gap: 10 }}>
              <T style={styles.section}>Votre espace</T>
              <View style={styles.stats}>
                <Stat
                  label="Parcelles"
                  value={snapshot ? String(snapshot.parcels.length) : "—"}
                  onPress={() => router.replace("/parcelles")}
                />
                {personal ? null : (
                  <Stat
                    label="Producteurs"
                    value={producerCount === null ? "—" : String(producerCount)}
                    onPress={() => router.replace("/producteurs")}
                  />
                )}
                <Stat
                  label="À envoyer"
                  value={String(waiting)}
                  tone={waiting ? "warning" : undefined}
                  onPress={() => router.replace("/envois")}
                />
              </View>
            </View>
          </View>
        </View>
        {error && !snapshot ? <Alert tone="info">{error}</Alert> : null}
      </View>
    </ScrollView>
  );
}

function Stat({
  label,
  value,
  onPress,
  tone,
}: {
  label: string;
  value: string;
  onPress: () => void;
  tone?: "warning";
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} : ${value}`}
      style={({ pressed }) => [styles.stat, pressed && { opacity: 0.6 }]}
    >
      <T
        style={{
          fontSize: 30,
          fontWeight: "700",
          color: tone ? colors.warning : colors.ink,
          letterSpacing: -0.5,
        }}
      >
        {value}
      </T>
      <T style={{ fontSize: 13, color: colors.muted }}>{label}</T>
    </Pressable>
  );
}

/** Raccourci en tuile (lot 8) : icône, libellé sur deux lignes, pastille or des nouveautés. */
function Tile({
  Icon,
  label,
  onPress,
  count = 0,
  urgent = false,
}: {
  Icon: typeof UserPlus;
  label: string;
  onPress: () => void;
  count?: number;
  urgent?: boolean;
}) {
  const badge = badgeText(count);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        badge ? `${label}, ${count} nouveau${count > 1 ? "x" : ""}` : label
      }
      style={({ pressed }) => [
        styles.tile,
        pressed && {
          backgroundColor: colors.surface,
          transform: [{ scale: 0.98 }],
        },
      ]}
    >
      <View style={styles.tileIcon}>
        <Icon size={22} color={colors.forest} />
      </View>
      <T style={styles.tileLabel} numberOfLines={2}>
        {label}
      </T>
      {badge ? (
        <View
          style={[styles.badge, urgent && styles.badgeUrgent]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          <T style={styles.badgeText}>{badge}</T>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    padding: 20,
    paddingTop: 96,
    gap: 8,
    overflow: "hidden",
    backgroundColor: colors.forest,
  },
  fary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: radius.xl,
    padding: 16,
    backgroundColor: colors.forest,
  },
  faryGo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: colors.gold,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 4,
  },
  heroShade: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(16,48,29,0.78)",
  },
  heroTitle: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  heroText: { color: "rgba(255,255,255,0.85)", lineHeight: 21, fontSize: 15 },
  track: { flexDirection: "row", gap: 4, marginTop: 10 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  segmentDone: { backgroundColor: colors.gold },
  segmentCurrent: { backgroundColor: "#fff" },
  heroFoot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  heroStep: { color: "rgba(255,255,255,0.85)", fontSize: 13 },
  heroGo: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: {
    flexDirection: "row",
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 16,
    overflow: "hidden",
    ...shadow.card,
  },
  stat: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 2,
    borderLeftWidth: 1,
    borderLeftColor: colors.line,
    marginLeft: -1,
  },
  section: { fontSize: 17, fontWeight: "700", color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "31%",
    minHeight: 104,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 10,
    justifyContent: "space-between",
    ...shadow.card,
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    color: colors.ink,
  },
  badge: {
    position: "absolute",
    top: 10,
    right: 10,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.canvas,
  },
  badgeUrgent: { borderColor: colors.danger },
  badgeText: { fontSize: 12, fontWeight: "700", color: colors.forest },
  actions: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  action: { flex: 1, alignItems: "center", gap: 8 },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  actionLabel: { fontSize: 13, textAlign: "center", lineHeight: 17 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
  },
});
