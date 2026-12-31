/**
 * Accueil de l'agent : « Ma tournée » (app agent V2 « terrain d'abord », 2027, maquette Figma).
 *
 * En haut, l'avancement du jour (visites faites sur la tournée). Puis l'état des envois, la
 * prochaine visite en grand avec une seule action principale, les visites suivantes dans l'ordre
 * de passage, la reprise d'un enrôlement et les demandes d'aide. Tout ce que l'agent crée passe
 * par le bouton « + » de la barre du bas. Les données viennent des mêmes sources qu'avant
 * (priorités, file d'envoi, demandes d'aide) : rien ne change côté serveur.
 */
import * as Linking from "expo-linking";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowRight, Bell, Bug, CalendarDays, Check, ChevronRight, ClipboardCheck, CloudUpload, Footprints, Inbox, ListChecks, LocateFixed, Mic, Navigation, Phone, Sprout, TriangleAlert } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { GreenBand, Initials, Panel, RoundButton } from "@/components/agent-ui";
import { setHelpCount } from "@/components/bottom-nav";
import { PushCard } from "@/components/push-card";
import { SyncStrip } from "@/components/sync-strip";
import { Alert, T, initialsOf } from "@/components/ui";
import { type ByKind, countOf, loadBadges } from "@/lib/badges";
import { api } from "@/lib/client";
import { type DraftMeta, loadDraft } from "@/lib/enrolment-draft";
import { ago } from "@/lib/format";
import { distanceM, formatDistance } from "@/lib/geo";
import { todayIso, todo } from "@/lib/itinerary";
import { loadPack } from "@/lib/itinerary-data";
import { pageColumn, useLayout } from "@/lib/layout";
import { usePosition } from "@/lib/position";
import { cachedGet } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { freshness } from "@/lib/parcel-cache";
import type { HelpRequest } from "@/lib/producer";
import { type Priority, buildRound, targetPath, tourKey, visitsToday } from "@/lib/round";
import { visitRoute } from "@/lib/routes";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { store } from "@/lib/storage";
import { tourUrl } from "@/lib/tour";
import { colors, radius } from "@/theme";

/** Étapes du brouillon d'enrôlement (lot 19F). */
const STEPS = ["Producteur", "Contour", "Foncier", "Sol et eau", "Cultures", "Récapitulatif"];

/**
 * Type de visite, dit avec une icône et une couleur (et non le niveau « Critique / Élevé ») :
 * l'agent voit d'un coup d'œil s'il s'agit d'une maladie, d'une demande, d'un retard ou d'un contour.
 */
const KIND: Record<string, { Icon: typeof Bug; label: string; fg: string; bg: string }> = {
  diagnostic: { Icon: Bug, label: "Maladie", fg: colors.danger, bg: colors.dangerBg },
  help: { Icon: Inbox, label: "Demande d'aide", fg: colors.info, bg: colors.infoBg },
  itinerary: { Icon: Sprout, label: "Travaux en retard", fg: colors.warning, bg: colors.warningBg },
  parcel: { Icon: Footprints, label: "Contour à vérifier", fg: colors.forest, bg: colors.brand50 },
};
const kindOf = (r: Priority) => KIND[r.kind] ?? KIND.parcel!;

const today = () => new Date().toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export function AgentHome() {
  const { me, workspace } = useSession();
  const router = useRouter();
  const layout = useLayout();
  const { canCreate, snapshot, syncing, error, sync, now, permissions } = useSpaceData();
  const { ops } = useOutbox();
  const [draft, setDraft] = useState<DraftMeta | null>(null);
  const [rows, setRows] = useState<Priority[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [help, setHelp] = useState<HelpRequest[]>([]);
  const [unread, setUnread] = useState(0);
  const [badges, setBadges] = useState<ByKind | null>(null);
  const [late, setLate] = useState(0);
  const key = tourKey(workspace ?? "");

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void loadDraft(workspace).then((d) => setDraft(d?.meta ?? null));
      // Copies hors ligne utiles sur le terrain (guide, communes), comme avant.
      void cachedGet(api, "/api/v1/field-guide/", { workspace }).catch(() => undefined);
      void cachedGet(api, "/api/v1/communes/", { workspace }).catch(() => undefined);
      void cachedGet<Priority[]>(api, "/api/v1/priorities/", { workspace })
        .then((r) => {
          setRows(r.data);
          setOffline(r.offline);
        })
        .catch(() => setRows([]));
      void loadBadges(api).then(setBadges);
      void loadPack(workspace)
        .then((r) => setLate(r.pack ? todo(r.pack, [], todayIso()).length : 0))
        .catch(() => undefined);
      // La tournée choisie sur l'écran Priorités (relue à chaque retour sur l'accueil).
      void store.get(key).then((saved) => setPicked(saved ? (JSON.parse(saved) as string[]) : null));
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
    }, [workspace, key]),
  );

  const visited = useMemo(() => visitsToday(ops, workspace ?? ""), [ops, workspace]);
  const round = useMemo(() => buildRound(rows ?? [], picked, visited, null), [rows, picked, visited]);
  const mine = ops.filter((o) => o.workspace === workspace);
  const waiting = mine.filter((o) => o.status === "pending").length;
  const problems = mine.filter((o) => o.status === "rejected" || o.status === "conflict").length;
  const can = (p: string) => permissions.includes(p);
  const [next, ...rest] = round.todo;
  const answered = countOf(badges, ["diagnostic_answered"]);

  // Distance des visites : position déjà accordée au navigateur, ou demandée d'un toucher.
  const { fix, locate } = usePosition();
  const [here, setHere] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions || !navigator.geolocation) return;
    void navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((p) => {
        if (p.state === "granted") navigator.geolocation.getCurrentPosition((g) => setHere([g.coords.longitude, g.coords.latitude]), () => undefined, { maximumAge: 300000 });
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (fix) setHere(fix.position);
  }, [fix]);
  const where = (r: Priority) => (here && r.parcel?.centroid ? formatDistance(distanceM(here, r.parcel.centroid as [number, number])) : null);

  const start = (r: Priority) => {
    if (r.parcel && can("visits.create") && (r.kind === "parcel" || r.kind === "itinerary")) router.push(visitRoute(r.parcel.id));
    else router.push(targetPath(r) as never);
  };
  const route = (r: Priority) => {
    const url = tourUrl([{ id: r.id, centroid: (r.parcel?.centroid as [number, number] | null) ?? null }], here);
    if (url) void Linking.openURL(url);
  };
  const name = (r: Priority) => r.producer_name || r.parcel?.local_name || "Parcelle";
  const call = (r: Priority) => {
    if (r.producer_phone) void Linking.openURL(`tel:${r.producer_phone.replace(/\s/g, "")}`);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <GreenBand bottom={22}>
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
              <T style={styles.date} numberOfLines={1}>
                {me?.first_name ? `Bonjour ${me.first_name} · ${today()}` : today()}
              </T>
              <T style={styles.title} accessibilityRole="header">
                Ma tournée
              </T>
            </View>
            <RoundButton Icon={Bell} label={unread ? `Notifications : ${unread} nouvelles` : "Notifications"} dot={unread > 0} onPress={() => router.push("/notifications")} />
          </View>

          <Pressable
            onPress={() => router.push("/priorites")}
            accessibilityRole="button"
            accessibilityLabel={round.total ? `${round.done} visites faites sur ${round.total}. Modifier ma tournée` : "Choisir les visites du jour"}
            style={({ pressed }) => [styles.progress, pressed && { opacity: 0.9 }]}
          >
            <View style={styles.progressRow}>
              <T style={styles.progressTitle}>
                {round.total ? `${round.done} visite${round.done > 1 ? "s" : ""} faite${round.done > 1 ? "s" : ""} sur ${round.total}` : "Aucune visite prévue"}
              </T>
              {round.total ? <T style={styles.progressPct}>{`${round.percent} %`}</T> : null}
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${round.percent}%` }]} />
            </View>
            <View style={styles.progressRow}>
              <T style={styles.progressSub} numberOfLines={1}>
                {round.todo.length ? `Reste ${round.todo.length} visite${round.todo.length > 1 ? "s" : ""}` : round.total ? "Tournée terminée" : "Choisissez vos visites du jour"}
              </T>
              <T style={styles.progressLink}>Modifier</T>
            </View>
          </Pressable>
        </View>
      </GreenBand>

      <View style={[pageColumn, { paddingHorizontal: layout.rail ? 24 : 20, paddingTop: 16, gap: 14 }]}>
        {problems || waiting ? (
          <Pressable
            onPress={() => router.replace("/envois")}
            accessibilityRole="button"
            style={({ pressed }) => [styles.outbox, problems > 0 && { backgroundColor: colors.dangerBg }, pressed && { opacity: 0.85 }]}
          >
            {problems ? <TriangleAlert size={20} color={colors.danger} /> : <CloudUpload size={20} color={colors.warning} />}
            <T style={[styles.outboxText, { color: problems ? colors.danger : colors.warning }]} numberOfLines={2}>
              {problems ? `${problems} envoi${problems > 1 ? "s" : ""} à reprendre` : `${waiting} envoi${waiting > 1 ? "s" : ""} en attente du réseau`}
            </T>
            <T style={[styles.outboxGo, { color: problems ? colors.danger : colors.warning }]}>Voir</T>
          </Pressable>
        ) : null}
        {offline ? <Alert tone="warning">Sans réseau : tournée de la dernière mise à jour.</Alert> : null}


        {next ? (
          <>
            <T style={styles.h2}>Prochaine visite</T>
            <View style={styles.next}>
              <Pressable onPress={() => router.push(targetPath(next) as never)} accessibilityRole="button" accessibilityLabel={`${name(next)} : ${next.reason}`} style={styles.nextHead}>
                <View style={styles.num}>
                  <T style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>{round.done + 1}</T>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 18, fontWeight: "600" }} numberOfLines={1}>
                    {name(next)}
                  </T>
                  <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={2}>
                    {next.reason}
                  </T>
                </View>
                <ChevronRight size={20} color={colors.muted} />
              </Pressable>
              <View style={styles.tags}>
                <View style={[styles.tag, styles.tagIcon, { backgroundColor: kindOf(next).bg }]}>
                  {(() => {
                    const K = kindOf(next);
                    return <K.Icon size={14} color={K.fg} strokeWidth={2.4} />;
                  })()}
                  <T style={[styles.tagText, { color: kindOf(next).fg }]}>{kindOf(next).label}</T>
                </View>
                {next.level === "critical" ? (
                  <View style={[styles.tag, { backgroundColor: colors.danger }]}>
                    <T style={[styles.tagText, { color: "#fff" }]}>Urgent</T>
                  </View>
                ) : null}
                {where(next) ? (
                  <View style={[styles.tag, { backgroundColor: colors.subtle }]}>
                    <T style={[styles.tagText, { color: colors.muted }]}>{where(next)}</T>
                  </View>
                ) : next.parcel?.centroid ? (
                  <Pressable onPress={locate} accessibilityRole="button" style={[styles.tag, styles.tagIcon, { backgroundColor: colors.subtle }]}>
                    <LocateFixed size={14} color={colors.forest} strokeWidth={2.4} />
                    <T style={[styles.tagText, { color: colors.forest }]}>Distance</T>
                  </Pressable>
                ) : null}
                {next.parcel?.local_name && next.producer_name ? (
                  <View style={[styles.tag, { backgroundColor: colors.subtle }]}>
                    <T style={[styles.tagText, { color: colors.muted }]} numberOfLines={1}>
                      {next.parcel.local_name}
                    </T>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable onPress={() => start(next)} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]}>
                  <ClipboardCheck size={20} color="#fff" strokeWidth={2.2} />
                  <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                    {next.parcel && can("visits.create") && (next.kind === "parcel" || next.kind === "itinerary")
                      ? "Démarrer la visite"
                      : next.kind === "diagnostic"
                        ? "Voir le diagnostic"
                        : next.kind === "help"
                          ? "Répondre"
                          : "Ouvrir"}
                  </T>
                </Pressable>
                {next.producer_phone ? (
                  <Pressable onPress={() => call(next)} accessibilityRole="button" accessibilityLabel={`Appeler ${name(next)}`} style={({ pressed }) => [styles.square, pressed && { opacity: 0.85 }]}>
                    <Phone size={22} color={colors.forest} />
                  </Pressable>
                ) : null}
                {next.parcel?.centroid ? (
                  <Pressable onPress={() => route(next)} accessibilityRole="button" accessibilityLabel="Itinéraire vers la parcelle" style={({ pressed }) => [styles.square, pressed && { opacity: 0.85 }]}>
                    <Navigation size={22} color={colors.forest} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </>
        ) : rows ? (
          <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 22 }}>
            <Check size={30} color={colors.leaf} strokeWidth={2.6} />
            <T style={{ fontSize: 17, fontWeight: "600", textAlign: "center" }}>{round.total ? "Toutes les visites sont faites" : "Rien d'urgent aujourd'hui"}</T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center" }}>
              {round.total ? "Pensez à envoyer vos fiches quand le réseau revient." : "Ajoutez des visites depuis les priorités du jour."}
            </T>
          </Panel>
        ) : null}

        {rest.length ? (
          <>
            <T style={styles.h2}>Ensuite</T>
            <View style={{ gap: 10 }}>
              {rest.slice(0, 4).map((r, i) => {
                const K = kindOf(r);
                return (
                  <Pressable key={r.id} onPress={() => router.push(targetPath(r) as never)} accessibilityRole="button" accessibilityLabel={`${name(r)} : ${K.label}, ${r.reason}`} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
                    <View style={styles.rowNum}>
                      <T style={{ color: colors.forest, fontSize: 15, fontWeight: "600" }}>{round.done + 2 + i}</T>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                        {name(r)}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                        {[r.reason, where(r)].filter(Boolean).join(" · ")}
                      </T>
                    </View>
                    <View style={[styles.kindDot, { backgroundColor: K.bg }]}>
                      <K.Icon size={18} color={K.fg} strokeWidth={2.2} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {answered && can("diagnostics.view") ? (
          <Pressable onPress={() => router.push("/diagnostic")} accessibilityRole="button" style={({ pressed }) => [styles.outbox, { backgroundColor: colors.infoBg }, pressed && { opacity: 0.85 }]}>
            <Bug size={20} color={colors.info} />
            <T style={[styles.outboxText, { color: colors.info }]} numberOfLines={2}>
              {`${answered} diagnostic${answered > 1 ? "s" : ""} avec la réponse de l'agronome`}
            </T>
            <T style={[styles.outboxGo, { color: colors.info }]}>Voir</T>
          </Pressable>
        ) : null}

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={() => router.push("/priorites")} accessibilityRole="button" accessibilityLabel="Toutes les priorités du jour" style={({ pressed }) => [styles.half, pressed && { opacity: 0.8 }]}>
            <ListChecks size={20} color={colors.forest} />
            <T style={styles.halfText} numberOfLines={1}>
              Priorités
            </T>
          </Pressable>
          <Pressable onPress={() => router.push("/agenda")} accessibilityRole="button" accessibilityLabel="Mon agenda" style={({ pressed }) => [styles.half, pressed && { opacity: 0.8 }]}>
            <CalendarDays size={20} color={colors.forest} />
            <T style={styles.halfText} numberOfLines={1}>
              Agenda
            </T>
          </Pressable>
        </View>

        {canCreate && draft ? (
          <Pressable onPress={() => router.push("/parcelles/nouvelle")} accessibilityRole="button" style={styles.draft}>
            <Footprints size={22} color={colors.forest} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ fontSize: 15, fontWeight: "600" }}>Reprendre l&apos;enrôlement</T>
              <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                {`Étape ${draft.step + 1}/${STEPS.length} · ${draft.label || "Parcelle"} · ${freshness(draft.saved_at, now)}`}
              </T>
            </View>
            <ArrowRight size={20} color={colors.forest} />
          </Pressable>
        ) : null}

        {can("producers.view") && help.length ? (
          <Panel style={{ paddingVertical: 4 }}>
            <Pressable onPress={() => router.push("/demandes")} accessibilityRole="button" accessibilityLabel={`Demandes d'aide : ${help.length} à traiter`} style={styles.helpHead}>
              <Inbox size={20} color={colors.forest} strokeWidth={2} />
              <T style={{ flex: 1, fontSize: 16, fontWeight: "600" }}>Demandes d&apos;aide</T>
              <View style={[styles.count, !help.length && { backgroundColor: colors.subtle }]}>
                <T style={{ fontSize: 13, fontWeight: "600", color: colors.night }}>{help.length}</T>
              </View>
            </Pressable>
            {help.slice(0, 3).map((h) => {
                const [first = "", ...others] = h.producer.name.split(" ");
                return (
                  <Pressable
                    key={h.id}
                    onPress={() => router.push({ pathname: "/conversation/[id]", params: { id: h.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${h.producer.name} : ${h.topic_label}, il y a ${ago(h.created_at)}`}
                    style={({ pressed }) => [styles.helpRow, pressed && { opacity: 0.7 }]}
                  >
                    <Initials text={initialsOf(first, others.join(" "))} seed={h.producer.id} size={40} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T style={{ fontSize: 15, fontWeight: "600" }} numberOfLines={1}>
                        {h.producer.name}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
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
              })}
          </Panel>
        ) : null}

        {late && can("crop_cycles.manage") ? (
          <Pressable onPress={() => router.push("/itineraire")} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
            <ListChecks size={20} color={colors.forest} />
            <T style={styles.linkText}>{`Itinéraires : ${late} étape${late > 1 ? "s" : ""} à suivre`}</T>
            <ArrowRight size={18} color={colors.forest} />
          </Pressable>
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
  date: { color: colors.onForestMuted, fontSize: 14 },
  title: { color: "#fff", fontSize: 26, fontWeight: "600", lineHeight: 32 },
  progress: { marginTop: 18, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", padding: 16, gap: 10 },
  progressRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  progressTitle: { color: "#fff", fontSize: 17, fontWeight: "600", flexShrink: 1 },
  progressPct: { color: colors.lime, fontSize: 16, fontWeight: "600" },
  progressSub: { color: colors.onForestMuted, fontSize: 14, flexShrink: 1 },
  progressLink: { color: colors.lime, fontSize: 14, fontWeight: "600" },
  track: { height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  fill: { height: 10, borderRadius: 5, backgroundColor: colors.lime },
  outbox: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.warningBg, paddingHorizontal: 14, paddingVertical: 10 },
  outboxText: { flex: 1, fontSize: 14, fontWeight: "500" },
  outboxGo: { fontSize: 14, fontWeight: "600" },
  h2: { fontSize: 18, fontWeight: "600" },
  next: { backgroundColor: colors.canvas, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 },
  nextHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  num: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, maxWidth: "100%" },
  tagIcon: { flexDirection: "row", alignItems: "center", gap: 5 },
  kindDot: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  half: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, borderRadius: 18, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12 },
  halfText: { fontSize: 15, fontWeight: "600", color: colors.forest },
  tagText: { fontSize: 13, fontWeight: "500" },
  primary: { flex: 1, height: 56, borderRadius: 16, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  square: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, backgroundColor: colors.canvas, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
  rowNum: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  link: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  linkText: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.forest },
  draft: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: radius.lg, backgroundColor: colors.brand50, padding: 14 },
  helpHead: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 8, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  helpRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, borderTopWidth: 1, borderTopColor: colors.line },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});
