import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ArrowRight, ChevronRight, Plus, ScanLine, UserPlus } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelShape } from "@/components/parcel-shape";
import { ParcelSvgMap } from "@/components/parcel-svg-map";
import { SpaceHeader } from "@/components/space-header";
import { SyncStrip } from "@/components/sync-strip";
import { Alert, Group, SectionTitle, T } from "@/components/ui";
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
import { colors, radius, shadow } from "@/theme";

/** Nombre d'étapes du parcours d'enrôlement (voir app/parcelles/nouvelle.tsx). */
const STEPS = 6;

/** Accueil de l'app terrain : la carte du secteur, enrôler ou reprendre un brouillon, l'état des envois. */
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
  const column = (main: boolean) => ({ flex: layout.rail ? (main ? 1.35 : 1) : undefined, width: layout.rail ? undefined : ("100%" as const), gap: 12 });

  const parcelCount = snapshot ? snapshot.parcels.length : null;

  const enrolLine = draft
    ? `${draft.label || "Parcelle"} · étape ${draft.step + 1} sur ${STEPS} · ${freshness(draft.saved_at, now)}`
    : "Fonctionne sans réseau";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <SpaceHeader
        scopeName={scopeName}
        title={me?.first_name ? `Bonjour, ${me.first_name}` : "Bonjour"}
        subtitle={`${today.charAt(0).toUpperCase()}${today.slice(1)} · ${membership ? roleLabel(membership.roles) : "Espace personnel"}`}
      />

      <View style={[pageColumn, { paddingHorizontal: layout.rail ? 24 : 16, gap: 12, marginTop: 14 }]}>
        <SyncStrip workspace={workspace} />

        <View style={{ flexDirection: layout.rail ? "row" : "column", gap: 12, alignItems: "flex-start" }}>
          <View style={column(true)}>
            {canView ? (
              <Pressable
                onPress={() => router.replace("/parcelles")}
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir la carte de vos ${parcelCount ?? ""} parcelles`}
                style={({ pressed }) => [styles.hero, pressed && { opacity: 0.94 }]}
              >
                <ParcelSvgMap parcels={snapshot?.parcels ?? []} height={layout.rail ? 260 : 216} radius={22} interactive={false} />
                <View style={styles.heroBand} pointerEvents="none">
                  <View style={{ flex: 1 }}>
                    <T style={{ color: colors.onDarkMuted, fontSize: 13 }}>{personal ? "Mes parcelles" : "Votre secteur"}</T>
                    <T style={{ color: "#fff", fontSize: 22, fontWeight: "600", letterSpacing: -0.4 }}>
                      {parcelCount === null ? "Parcelles" : `${parcelCount} parcelle${parcelCount > 1 ? "s" : ""}`}
                    </T>
                  </View>
                  <View style={styles.heroPill}>
                    <T style={{ fontSize: 13.5, fontWeight: "600" }}>Ouvrir la carte</T>
                  </View>
                </View>
              </Pressable>
            ) : null}

            <View style={styles.stats}>
              {personal ? null : (
                <Stat label="Producteurs" value={producerCount === null ? "—" : String(producerCount)} onPress={() => router.replace("/producteurs")} />
              )}
              <Stat
                label={waiting ? "En attente d'envoi" : "Tout est envoyé"}
                value={String(waiting)}
                dot={waiting ? colors.gold : colors.leaf}
                onPress={() => router.replace("/envois")}
                divider={!personal}
              />
            </View>

            {canCreate ? (
              <Pressable
                onPress={() => router.push("/parcelles/nouvelle")}
                accessibilityRole="button"
                accessibilityLabel={draft ? `Reprendre l'enrôlement : ${enrolLine}` : "Enrôler une parcelle"}
                style={({ pressed }) => [styles.enrol, pressed && { transform: [{ scale: 0.985 }] }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>{draft ? "Reprendre l'enrôlement" : "Enrôler une parcelle"}</T>
                  <T style={{ color: colors.onDarkMuted, fontSize: 13 }} numberOfLines={1}>
                    {enrolLine}
                  </T>
                </View>
                <View style={styles.enrolIcon}>
                  {draft ? <ArrowRight size={20} color={colors.deep} strokeWidth={2.6} /> : <Plus size={22} color={colors.deep} strokeWidth={2.6} />}
                </View>
              </Pressable>
            ) : null}

            <View style={styles.shortcuts}>
              {canAddProducer && !personal ? <Shortcut Icon={UserPlus} label="Producteur" hint="Nouveau producteur" onPress={() => router.push("/producteurs/nouveau")} /> : null}
              {canView ? <Shortcut Icon={ScanLine} label="Scanner" hint="Scanner un AgroID" onPress={() => router.push("/scanner")} /> : null}
            </View>
          </View>

          <View style={column(false)}>
            <View style={{ gap: 8, marginTop: layout.rail ? 0 : 8 }}>
              <SectionTitle
                action={
                  canView ? (
                    <Pressable onPress={() => router.replace("/parcelles")} accessibilityRole="link" hitSlop={8}>
                      <T style={styles.link}>Tout voir</T>
                    </Pressable>
                  ) : undefined
                }
              >
                {recent.length ? "Derniers enrôlements" : "Parcelles de l'espace"}
              </SectionTitle>
              {recent.length ? (
                <Group>
                  {recent.map((o) => {
                    const r = (o.result ?? {}) as { id?: string; agroid?: string };
                    const sent = o.status === "applied" && r.id;
                    const cached = r.id ? byId.get(r.id) : undefined;
                    const geometry = (cached?.geometry ?? (o.payload.geometry as MultiPolygon | undefined)) ?? null;
                    return (
                      <Row
                        key={o.id}
                        geometry={geometry?.type === "MultiPolygon" ? geometry : null}
                        title={cached?.local_name || o.label}
                        sub={sent && r.agroid ? r.agroid : o.status === "pending" ? "En attente d'envoi" : "À reprendre"}
                        mono={Boolean(sent && r.agroid)}
                        tone={sent ? undefined : o.status === "pending" ? "warning" : "danger"}
                        onPress={() => (sent ? router.push(`/parcelles/${r.id}`) : router.replace("/envois"))}
                      />
                    );
                  })}
                </Group>
              ) : snapshot?.parcels.length ? (
                <Group>
                  {snapshot.parcels.slice(0, 5).map((p) => (
                    <Row
                      key={p.id}
                      geometry={p.geometry}
                      title={p.local_name || "Parcelle sans nom"}
                      sub={p.agroid ?? "AgroID en attente"}
                      mono={Boolean(p.agroid)}
                      onPress={() => router.push(`/parcelles/${p.id}`)}
                    />
                  ))}
                </Group>
              ) : (
                <View style={styles.empty}>
                  <ParcelShape geometry={null} size={40} />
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

function Stat({ label, value, onPress, dot, divider }: { label: string; value: string; onPress: () => void; dot?: string; divider?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} : ${value}`}
      style={({ pressed }) => [styles.stat, divider && styles.statLine, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
        <T style={{ fontSize: 22, fontWeight: "600", letterSpacing: -0.4 }}>{value}</T>
      </View>
      <T style={{ fontSize: 12.5, color: colors.muted }}>{label}</T>
    </Pressable>
  );
}

function Shortcut({ Icon, label, hint, onPress }: { Icon: typeof UserPlus; label: string; hint: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={hint} style={({ pressed }) => [styles.shortcut, pressed && { backgroundColor: colors.subtle }]}>
      <Icon size={18} color={colors.forest} strokeWidth={2} />
      <T style={{ fontSize: 14, fontWeight: "500" }}>{label}</T>
    </Pressable>
  );
}

function Row({
  geometry,
  title,
  sub,
  mono,
  tone,
  onPress,
}: {
  geometry: MultiPolygon | null;
  title: string;
  sub: string;
  mono?: boolean;
  tone?: "warning" | "danger";
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
      <ParcelShape geometry={geometry} size={40} radius={10} />
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: "500", fontSize: 15 }} numberOfLines={1}>
          {title}
        </T>
        <T mono={mono} style={{ fontSize: mono ? 12 : 12.5, color: tone ? colors[tone] : colors.muted }} numberOfLines={1}>
          {sub}
        </T>
      </View>
      <ChevronRight size={18} color={colors.lineStrong} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, overflow: "hidden" },
  heroBand: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: "rgba(13,42,27,0.72)",
  },
  heroPill: { height: 34, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.95)", alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: radius.lg, ...shadow.card },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 16, gap: 1 },
  statLine: { borderLeftWidth: 1, borderLeftColor: colors.line },
  enrol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    borderRadius: 16,
    backgroundColor: colors.deep,
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 10,
  },
  enrolIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  shortcuts: { flexDirection: "row", gap: 8 },
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "center",
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
  },
  link: { fontSize: 14, fontWeight: "500", color: colors.forest },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 14, minHeight: 60 },
  empty: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 14, ...shadow.card },
});
