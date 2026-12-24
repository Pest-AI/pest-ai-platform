/**
 * Accueil de l'agent (lot 19, maquette « Accueil agent ») : en-tête vert avec ses chiffres,
 * bandeau or pour enrôler (ou reprendre l'enrôlement), six grandes tuiles, demandes d'aide.
 * Les données viennent des mêmes sources qu'avant : rien ne change côté serveur.
 */
import { useFocusEffect, useRouter } from "expo-router";
import {
  ArrowRight,
  Bell,
  Camera,
  ClipboardCheck,
  CloudUpload,
  Footprints,
  Inbox,
  ListChecks,
  Mic,
  Route,
  ScanLine,
  UserCheck,
  UserPlus,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { BandStat, BigTile, GreenBand, Initials, Panel, RoundButton } from "@/components/agent-ui";
import { setHelpCount } from "@/components/bottom-nav";
import { PushCard } from "@/components/push-card";
import { SyncStrip } from "@/components/sync-strip";
import { Alert, T, initialsOf } from "@/components/ui";
import { type ByKind, countOf, loadBadges } from "@/lib/badges";
import { api } from "@/lib/client";
import { type DraftMeta, loadDraft } from "@/lib/enrolment-draft";
import type { PickedProducer } from "@/lib/field-data";
import { todayIso, todo } from "@/lib/itinerary";
import { loadPack } from "@/lib/itinerary-data";
import { ago } from "@/lib/format";
import { pageColumn, useLayout } from "@/lib/layout";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { freshness } from "@/lib/parcel-cache";
import type { HelpRequest } from "@/lib/producer";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import type { Paginated, Producer } from "@/lib/types";
import { colors, radius } from "@/theme";
import { visitRoute } from "@/lib/routes";

/** Étapes de l'enrôlement d'une parcelle (bandeau « Reprendre »). */
/** Étapes du brouillon d'enrôlement (lot 19F). */
const STEPS = ["Producteur", "Contour", "Foncier", "Sol et eau", "Cultures", "Récapitulatif"];

export function AgentHome() {
  const { me, workspace } = useSession();
  const router = useRouter();
  const layout = useLayout();
  const { org, canView, canCreate, snapshot, syncing, error, sync, now, permissions } = useSpaceData();
  const { ops } = useOutbox();
  const [draft, setDraft] = useState<DraftMeta | null>(null);
  const [producers, setProducers] = useState<number | null>(null);
  const [badges, setBadges] = useState<ByKind | null>(null);
  const [late, setLate] = useState(0);
  const [overdue, setOverdue] = useState(false);
  const [help, setHelp] = useState<HelpRequest[]>([]);
  const [prio, setPrio] = useState<{ critical: number; total: number } | null>(null);
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void loadDraft(workspace).then((d) => setDraft(d?.meta ?? null));
      // Nombre de producteurs : copie hors ligne d'abord, sinon une page du registre.
      void cachedOnly<PickedProducer[]>("producers:all", { workspace }).then((p) => {
        if (p) return setProducers(p.length);
        api
          .request<Paginated<Producer>>("/api/v1/producers/", { workspace, query: { page: 1 } })
          .then((r) => setProducers(r.count))
          .catch(() => undefined);
      });
      void cachedGet(api, "/api/v1/field-guide/", { workspace }).catch(() => undefined);
      void cachedGet(api, "/api/v1/communes/", { workspace }).catch(() => undefined);
      void loadPack(workspace)
        .then((r) => {
          const items = r.pack ? todo(r.pack, [], todayIso()) : [];
          setLate(items.length);
          setOverdue(items.some((i) => i.late > 0 || i.delays.length > 0));
        })
        .catch(() => undefined);
      void loadBadges(api).then(setBadges);
      // Lot 19E : priorités du jour et notifications non lues.
      void cachedGet<{ level: string }[]>(api, "/api/v1/priorities/", { workspace })
        .then((r) => setPrio({ critical: r.data.filter((x) => x.level === "critical").length, total: r.data.length }))
        .catch(() => undefined);
      void api
        .request<{ unread: number }>("/api/v1/notifications/count/")
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
      void cachedGet<HelpRequest[]>(api, "/api/v1/help-requests/", { workspace, query: { status: "open" } })
        .then((r) => {
          setHelp(r.data);
          setHelpCount(r.data.length);
        })
        .catch(() => undefined);
    }, [workspace]),
  );

  const mine = ops.filter((o) => o.workspace === workspace);
  const waiting = mine.filter((o) => o.status === "pending").length;
  const problems = mine.filter((o) => o.status === "rejected" || o.status === "conflict").length;
  const membership = me?.memberships.find((m) => m.workspace === workspace);
  const scope = org?.short_name || org?.name || membership?.organization_name || snapshot?.label || "";
  const can = (p: string) => permissions.includes(p);
  const canDiagnose = can("diagnostics.request");
  const answered = countOf(badges, ["diagnostic_answered"]);
  const tiles = [
    canDiagnose || can("diagnostics.view")
      ? { key: "diag", Icon: Camera, label: "Diagnostic", primary: true, count: answered, go: () => router.push(answered || !canDiagnose ? "/diagnostic" : "/diagnostic/nouveau") }
      : null,
    can("producers.create") ? { key: "prod", Icon: UserPlus, label: "Producteur", go: () => router.push("/producteurs/nouveau") } : null,
    // Lot 24J : confirmer qui continue d'une campagne à l'autre.
    can("producers.create") ? { key: "reen", Icon: UserCheck, label: "Ré-enrôlement", go: () => router.push("/reenrolement") } : null,
    canCreate ? { key: "parc", Icon: Footprints, label: "Parcelle", go: () => router.push("/parcelles/nouvelle") } : null,
    canView ? { key: "scan", Icon: ScanLine, label: "Scanner", go: () => router.push("/scanner") } : null,
    can("visits.create") ? { key: "visit", Icon: ClipboardCheck, label: "Visite", go: () => router.push(visitRoute()) } : null,
    can("crop_cycles.manage") ? { key: "iti", Icon: ListChecks, label: "Itinéraire", count: late, go: () => router.push("/itineraire") } : null,
  ].filter(Boolean) as { key: string; Icon: typeof Camera; label: string; primary?: boolean; count?: number; go: () => void }[];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <GreenBand bottom={56}>
        <View style={[pageColumn, { width: "100%" }]}>
          <View style={styles.headRow}>
            <Pressable
              onPress={() => router.push("/espaces")}
              accessibilityRole="button"
              accessibilityLabel="Mon compte et mes espaces"
              style={({ pressed }) => pressed && { opacity: 0.8 }}
            >
              <Initials text={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} gold />
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.name} numberOfLines={1}>
                {me?.first_name || "Bonjour"}
              </T>
              {scope ? (
                <View style={styles.scope}>
                  <View style={styles.scopeDot} />
                  <T style={styles.scopeText} numberOfLines={1}>
                    {scope}
                  </T>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={() => router.replace("/envois")}
              accessibilityRole="button"
              accessibilityLabel={problems ? `Envois : ${problems} à reprendre` : waiting ? `Envois : ${waiting} en attente` : "Envois : tout est envoyé"}
              style={({ pressed }) => [styles.cloud, problems > 0 && { backgroundColor: colors.danger }, pressed && { opacity: 0.8 }]}
            >
              <CloudUpload size={22} color="#fff" strokeWidth={2} />
              {waiting || problems ? <T style={styles.cloudText}>{problems || waiting}</T> : null}
            </Pressable>
            <RoundButton Icon={Bell} label={unread ? `Notifications : ${unread} nouvelles` : "Notifications"} dot={unread > 0} onPress={() => router.push("/notifications")} />
          </View>
          <View style={styles.stats}>
            <BandStat value={producers === null ? "—" : String(producers)} label="Producteurs" onPress={() => router.replace("/producteurs")} />
            <BandStat value={snapshot ? String(snapshot.parcels.length) : "—"} label="Parcelles" onPress={() => router.replace("/parcelles")} />
            <BandStat value={String(late)} label="À suivre" alert={overdue} onPress={can("crop_cycles.manage") ? () => router.push("/itineraire") : undefined} />
          </View>
        </View>
      </GreenBand>

      <View style={[pageColumn, { paddingHorizontal: layout.rail ? 24 : 20, marginTop: -32, gap: 16 }]}>
        <Pressable
          onPress={() => router.push("/priorites")}
          accessibilityRole="button"
          accessibilityLabel={prio ? `Priorités du jour : ${prio.total}, dont ${prio.critical} critiques` : "Priorités du jour"}
          style={({ pressed }) => [styles.banner, pressed && { transform: [{ scale: 0.99 }] }]}
        >
          <Route size={26} color={colors.night} strokeWidth={2} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={styles.bannerTitle} numberOfLines={1}>
              Priorités du jour
            </T>
            {prio ? (
              <T style={styles.bannerSub} numberOfLines={1}>
                {prio.total ? `${prio.total} visite${prio.total > 1 ? "s" : ""} à faire` : "Rien d'urgent"}
              </T>
            ) : null}
          </View>
          {prio?.critical ? (
            <View style={styles.critical}>
              <T style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>{prio.critical} critique{prio.critical > 1 ? "s" : ""}</T>
            </View>
          ) : null}
          <View style={styles.bannerGo}>
            <ArrowRight size={20} color={colors.gold} />
          </View>
        </Pressable>

        {tiles.length ? (
          <View style={styles.grid} accessibilityRole="menu">
            {tiles.map((t) => (
              <BigTile key={t.key} Icon={t.Icon} label={t.label} primary={t.primary} count={t.count} onPress={t.go} />
            ))}
          </View>
        ) : null}

        {canCreate && draft ? (
          <Pressable onPress={() => router.push("/parcelles/nouvelle")} accessibilityRole="button" style={styles.draft}>
            <Footprints size={22} color={colors.forest} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontWeight: "700" }}>Reprendre l&apos;enrôlement</T>
              <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                {`Étape ${draft.step + 1}/${STEPS.length} · ${draft.label || "Parcelle"} · ${freshness(draft.saved_at, now)}`}
              </T>
            </View>
            <ArrowRight size={20} color={colors.forest} />
          </Pressable>
        ) : null}

        {can("producers.view") ? (
          <Panel style={{ paddingVertical: 4 }}>
            <Pressable
              onPress={() => router.replace("/demandes")}
              accessibilityRole="button"
              accessibilityLabel={`Demandes d'aide : ${help.length} à traiter`}
              style={styles.helpHead}
            >
              <Inbox size={20} color={colors.forest} strokeWidth={2} />
              <T style={{ flex: 1, fontSize: 16, fontWeight: "700" }}>Demandes d&apos;aide</T>
              <View style={[styles.count, !help.length && { backgroundColor: colors.subtle }]}>
                <T style={{ fontSize: 13, fontWeight: "700", color: colors.night }}>{help.length}</T>
              </View>
            </Pressable>
            {help.length === 0 ? (
              <T style={styles.helpEmpty}>Aucune demande en attente.</T>
            ) : (
              help.slice(0, 2).map((h) => {
                const [first = "", ...rest] = h.producer.name.split(" ");
                return (
                  <Pressable
                    key={h.id}
                    onPress={() => router.push({ pathname: "/conversation/[id]", params: { id: h.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${h.producer.name} : ${h.topic_label}, il y a ${ago(h.created_at)}`}
                    style={({ pressed }) => [styles.helpRow, pressed && { opacity: 0.7 }]}
                  >
                    <Initials text={initialsOf(first, rest.join(" "))} seed={h.producer.id} size={40} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 15, fontWeight: "700" }} numberOfLines={1}>
                        {h.producer.name}
                      </T>
                      <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                        {`${h.topic_label} · ${ago(h.created_at)}`}
                      </T>
                    </View>
                    {h.has_audio ? (
                      <View style={styles.play}>
                        <Mic size={18} color={colors.night} strokeWidth={2.2} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </Panel>
        ) : null}

        <SyncStrip workspace={workspace as string} />
        <PushCard personal={false} />
        {error && !snapshot ? <Alert tone="info">{error}</Alert> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { color: "#fff", fontSize: 22, fontWeight: "700" },
  scope: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  scopeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  scopeText: { color: colors.onForestMuted, fontSize: 13, fontWeight: "700", flexShrink: 1 },
  cloud: {
    height: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.14)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  cloudText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  stats: { flexDirection: "row", gap: 8, marginTop: 20 },
  banner: {
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.gold,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 18,
    paddingRight: 10,
    shadowColor: colors.night,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  bannerTitle: { fontSize: 17, fontWeight: "700", color: colors.night },
  bannerSub: { fontSize: 12, fontWeight: "700", color: colors.night, opacity: 0.75 },
  critical: { height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: colors.danger, justifyContent: "center" },
  draft: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: radius.lg, backgroundColor: colors.brand50, padding: 14 },
  bannerGo: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.night, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  helpHead: { flexDirection: "row", alignItems: "center", gap: 8, height: 46 },
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 8, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  helpEmpty: { color: colors.muted, fontSize: 14, fontWeight: "700", paddingBottom: 12 },
  helpRow: { flexDirection: "row", alignItems: "center", gap: 12, height: 62, borderTopWidth: 1, borderTopColor: colors.line },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});
