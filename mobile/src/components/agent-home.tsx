/**
 * Accueil de l'agent (2027, direction artistique « météo et champs ») : salutation et recherche
 * sur fond vert, carte météo du jour de la prochaine parcelle visitée, raccourcis, puis la
 * tournée du jour (prochaine visite en grand, visites suivantes en cartes illustrées), l'état
 * des envois, la reprise d'un enrôlement et les demandes d'aide. Tout ce que l'agent crée passe
 * par le bouton « + » de la barre du bas. Les données viennent des mêmes sources qu'avant
 * (priorités, file d'envoi, demandes d'aide) : rien ne change côté serveur.
 */
import * as Linking from "expo-linking";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowRight, Bell, Bug, CalendarDays, Check, ChevronDown, ClipboardCheck, CloudUpload, Footprints, Inbox, ListChecks, LocateFixed, MapPin, Mic, Navigation, Phone, Scale, ScanLine, Search, Sprout, TriangleAlert, UserPlus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Initials, Panel } from "@/components/agent-ui";
import { type FieldTone, FieldArt, SkyArt } from "@/components/home-art";
import { setHelpCount } from "@/components/bottom-nav";
import { kindOf } from "@/components/priority-kind";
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
import { pageColumn } from "@/lib/layout";
import { usePosition } from "@/lib/position";
import { cachedGet } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { type ParcelWeather, degrees, greeting, skyOf, sprayHint, todayWeather } from "@/lib/home-weather";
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


/** « Jeudi 31 décembre 2026 ». */
const longDate = () => {
  const d = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return d.charAt(0).toUpperCase() + d.slice(1);
};

export function AgentHome() {
  const { me, workspace } = useSession();
  const router = useRouter();
  const { org, canCreate, snapshot, syncing, error, sync, now, permissions } = useSpaceData();
  const insets = useSafeAreaInsets();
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

  // Météo du jour : parcelle de la prochaine visite, sinon la première parcelle gardée.
  const weatherParcel = next?.parcel?.id ?? snapshot?.parcels[0]?.id ?? null;
  const [weather, setWeather] = useState<ParcelWeather | null>(null);
  useEffect(() => {
    if (!workspace || !weatherParcel) return;
    let alive = true;
    void cachedGet<ParcelWeather>(api, `/api/v1/parcels/${weatherParcel}/weather/`, { workspace })
      .then((r) => alive && setWeather(r.data))
      .catch(() => alive && setWeather(null));
    return () => {
      alive = false;
    };
  }, [workspace, weatherParcel]);
  const wx = todayWeather(weather, todayIso());
  const hint = wx ? sprayHint(wx) : null;
  const place = next?.parcel?.local_name
    ? `${next.parcel.local_name}${next.producer_name ? ` · ${next.producer_name}` : ""}`
    : (snapshot?.parcels.find((p) => p.id === weatherParcel)?.local_name ?? org?.name ?? "Ma zone");

  const shortcuts = [
    { key: "visit", Icon: ClipboardCheck, label: "Visite", fg: colors.forest, bg: colors.brand50, go: () => router.push(visitRoute()), need: "visits.create" },
    { key: "enrol", Icon: UserPlus, label: "Enrôler", fg: colors.info, bg: colors.infoBg, go: () => router.push("/producteurs/nouveau"), need: "producers.create" },
    { key: "diag", Icon: Bug, label: "Diagnostic", fg: colors.danger, bg: colors.dangerBg, go: () => router.push("/diagnostic/nouveau"), need: "diagnostics.request" },
    { key: "weigh", Icon: Scale, label: "Pesée", fg: colors.warning, bg: colors.goldSoft, go: () => router.push("/pesee"), need: "crop_cycles.manage" },
  ].filter((t) => can(t.need));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <View style={[styles.hero, { paddingTop: insets.top + 18 }]}>
        <View style={[pageColumn, { paddingHorizontal: 20, gap: 18 }]}>
          <View style={styles.headRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.hello} numberOfLines={2} accessibilityRole="header">
                {`${greeting(new Date().getHours())}, `}
                <T style={styles.helloName}>{me?.first_name || "agent"}</T>
              </T>
              <Pressable onPress={() => router.push("/agenda")} accessibilityRole="button" accessibilityLabel="Ouvrir mon agenda" style={styles.dateRow} hitSlop={6}>
                <T style={styles.date} numberOfLines={1}>
                  {longDate()}
                </T>
                <ChevronDown size={18} color={colors.onForestMuted} />
              </Pressable>
            </View>
            <Pressable onPress={() => router.push("/notifications")} accessibilityRole="button" accessibilityLabel={unread ? `Notifications : ${unread} nouvelles` : "Notifications"} hitSlop={6} style={styles.bell}>
              <Bell size={22} color="#fff" strokeWidth={2} />
              {unread ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable onPress={() => router.push("/espaces")} accessibilityRole="button" accessibilityLabel="Mon compte et mes espaces" style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.85 }]}>
              <Initials text={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} gold size={48} />
            </Pressable>
          </View>

          <View style={styles.search}>
            <Pressable onPress={() => router.push("/producteurs")} accessibilityRole="search" accessibilityLabel="Chercher un producteur ou une parcelle" style={styles.searchHit}>
              <Search size={22} color={colors.onForestMuted} />
              <T style={styles.searchText} numberOfLines={1}>
                Producteur, parcelle, AgroID…
              </T>
            </Pressable>
            {can("parcels.view") ? (
              <Pressable onPress={() => router.push("/scanner")} accessibilityRole="button" accessibilityLabel="Scanner un QR code AgroID" hitSlop={8} style={styles.scan}>
                <ScanLine size={22} color="#fff" />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View style={[pageColumn, { paddingHorizontal: 20, marginTop: -88, gap: 18 }]}>
        <View style={styles.weather}>
          <View style={styles.placeRow}>
            <MapPin size={20} color={colors.ink} strokeWidth={2} />
            <T style={styles.place} numberOfLines={1}>
              {place}
            </T>
          </View>
          {wx ? (
            <>
              <View style={styles.tempRow}>
                <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                  <T style={styles.temp}>{degrees(wx.temp)}</T>
                  <T style={styles.unit}>°C</T>
                </View>
                <View style={{ gap: 2, marginLeft: 14, marginTop: 10 }}>
                  <T style={styles.hl}>{`Max : ${wx.high === null ? "—" : `${Math.round(wx.high)}°C`}`}</T>
                  <T style={styles.hl}>{`Min : ${wx.low === null ? "—" : `${Math.round(wx.low)}°C`}`}</T>
                </View>
                <View style={{ flex: 1 }} />
                <SkyArt sky={skyOf(wx)} size={96} />
              </View>
              {wx.label ? <T style={styles.sky}>{`${wx.label}${wx.live ? "" : " · prévision du jour"}`}</T> : null}
              <View style={styles.dashed} />
              <View style={styles.metrics}>
                <Metric label="Humidité" value={wx.humidity === null ? "—" : `${Math.round(wx.humidity)} %`} />
                <Metric label="Pluie" value={wx.rainMm === null ? "—" : `${String(Math.round(wx.rainMm * 10) / 10).replace(".", ",")} mm`} />
                <Metric label="Risque" value={wx.rainChance === null ? "—" : `${wx.rainChance} %`} />
                <Metric label="Vent" value={wx.wind === null ? "—" : `${Math.round(wx.wind)} km/h`} />
              </View>
              {hint ? (
                <View style={[styles.hint, !hint.ok && { backgroundColor: colors.warningBg }]}>
                  <Sprout size={18} color={hint.ok ? colors.forest : colors.warning} />
                  <T style={[styles.hintText, !hint.ok && { color: colors.warning }]}>{hint.text}</T>
                </View>
              ) : null}
            </>
          ) : (
            <T style={{ color: colors.muted, fontSize: 14, marginTop: 10 }}>
              {weatherParcel ? "Météo pas encore disponible pour cette parcelle (position ou réseau)." : "La météo s'affiche dès qu'une parcelle est gardée sur le téléphone."}
            </T>
          )}
        </View>

        {shortcuts.length ? (
          <View style={{ gap: 12 }}>
            <T style={styles.h2}>Raccourcis</T>
            <View style={styles.tiles}>
              {shortcuts.map((t) => (
                <Pressable key={t.key} onPress={t.go} accessibilityRole="button" style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
                  <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
                    <t.Icon size={26} color={t.fg} strokeWidth={2} />
                  </View>
                  <T style={styles.tileText} numberOfLines={1}>
                    {t.label}
                  </T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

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

        <View style={{ gap: 12 }}>
          <View style={styles.sectionRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.h2}>Ma tournée du jour</T>
              <T style={{ fontSize: 14, color: colors.muted }}>
                {round.total ? `${round.done} visite${round.done > 1 ? "s" : ""} faite${round.done > 1 ? "s" : ""} sur ${round.total} · ${round.percent} %` : "Aucune visite choisie"}
              </T>
            </View>
            <Pressable onPress={() => router.push("/priorites")} accessibilityRole="button" accessibilityLabel="Voir et modifier ma tournée" hitSlop={8}>
              <T style={styles.more}>{round.total ? "Modifier" : "Choisir"}</T>
            </Pressable>
          </View>
          {round.total ? (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${round.percent}%` }]} />
            </View>
          ) : null}

          {next ? (
            <View style={styles.next}>
              <Pressable onPress={() => router.push(targetPath(next) as never)} accessibilityRole="button" accessibilityLabel={`Prochaine visite : ${name(next)}, ${next.reason}`}>
                <FieldArt tone={toneOf(next)} seed={0} height={132}>
                  <View style={styles.artTop}>
                    <View style={styles.badge}>
                      <T style={styles.badgeText}>{`Prochaine · n° ${round.done + 1}`}</T>
                    </View>
                    {next.level === "critical" ? (
                      <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                        <T style={[styles.badgeText, { color: "#fff" }]}>Urgent</T>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.artBottom}>
                    <View style={[styles.kindPill, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
                      {(() => {
                        const K = kindOf(next);
                        return <K.Icon size={14} color={K.fg} strokeWidth={2.4} />;
                      })()}
                      <T style={[styles.kindText, { color: kindOf(next).fg }]}>{kindOf(next).label}</T>
                    </View>
                    {where(next) ? (
                      <View style={[styles.kindPill, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
                        <T style={[styles.kindText, { color: colors.ink }]}>{where(next)}</T>
                      </View>
                    ) : next.parcel?.centroid ? (
                      <Pressable onPress={locate} accessibilityRole="button" style={[styles.kindPill, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
                        <LocateFixed size={14} color={colors.forest} strokeWidth={2.4} />
                        <T style={[styles.kindText, { color: colors.forest }]}>Distance</T>
                      </Pressable>
                    ) : null}
                  </View>
                </FieldArt>
              </Pressable>
              <View style={{ padding: 16, gap: 12 }}>
                <View>
                  <T style={{ fontSize: 19, fontWeight: "700" }} numberOfLines={1}>
                    {name(next)}
                  </T>
                  <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={2}>
                    {[next.parcel?.local_name && next.producer_name ? next.parcel.local_name : null, next.reason].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable onPress={() => start(next)} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]}>
                    <ClipboardCheck size={20} color="#fff" strokeWidth={2.2} />
                    <T style={{ color: "#fff", fontSize: 15, fontWeight: "700", flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit>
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
            </View>
          ) : rows ? (
            <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 22 }}>
              <Check size={30} color={colors.leaf} strokeWidth={2.6} />
              <T style={{ fontSize: 17, fontWeight: "600", textAlign: "center" }}>{round.total ? "Toutes les visites sont faites" : "Rien d'urgent aujourd'hui"}</T>
              <T style={{ fontSize: 14, color: colors.muted, textAlign: "center" }}>
                {round.total ? "Pensez à envoyer vos fiches quand le réseau revient." : "Ajoutez des visites depuis les priorités du jour."}
              </T>
            </Panel>
          ) : null}
        </View>

        {rest.length ? (
          <View style={{ gap: 12 }}>
            <View style={styles.sectionRow}>
              <T style={[styles.h2, { flex: 1 }]}>Ensuite</T>
              <Pressable onPress={() => router.push("/priorites")} accessibilityRole="button" hitSlop={8}>
                <T style={styles.more}>Tout voir</T>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
              {rest.slice(0, 6).map((r, i) => {
                const K = kindOf(r);
                return (
                  <Pressable key={r.id} onPress={() => router.push(targetPath(r) as never)} accessibilityRole="button" accessibilityLabel={`${name(r)} : ${K.label}, ${r.reason}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
                    <FieldArt tone={toneOf(r)} seed={i + 1} height={96}>
                      <View style={styles.artTop}>
                        <View style={styles.badge}>
                          <T style={styles.badgeText}>{`n° ${round.done + 2 + i}`}</T>
                        </View>
                        <View style={[styles.kindRound, { backgroundColor: K.bg }]}>
                          <K.Icon size={16} color={K.fg} strokeWidth={2.3} />
                        </View>
                      </View>
                    </FieldArt>
                    <View style={{ padding: 12, gap: 2 }}>
                      <T style={{ fontSize: 15, fontWeight: "700" }} numberOfLines={1}>
                        {name(r)}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={2}>
                        {[r.reason, where(r)].filter(Boolean).join(" · ")}
                      </T>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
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

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
        {label}
      </T>
      <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

/** Teinte de l'illustration selon le motif de la visite. */
function toneOf(r: Priority): FieldTone {
  return r.kind === "diagnostic" ? "danger" : r.kind === "help" ? "info" : r.kind === "itinerary" ? "gold" : "forest";
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.forest, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingBottom: 112 },
  hello: { color: "#fff", fontSize: 24, fontWeight: "400", lineHeight: 31 },
  helloName: { color: "#fff", fontSize: 24, fontWeight: "700", lineHeight: 31 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, alignSelf: "flex-start" },
  date: { color: colors.onForestMuted, fontSize: 16 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  bellDot: { position: "absolute", top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.forest },
  avatar: { borderRadius: 30, borderWidth: 3, borderColor: "rgba(255,255,255,0.25)" },
  search: { flexDirection: "row", alignItems: "center", height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.10)", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)", paddingLeft: 18, paddingRight: 8 },
  searchHit: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: "100%" },
  searchText: { flex: 1, color: colors.onForestMuted, fontSize: 16 },
  scan: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  weather: { backgroundColor: colors.canvas, borderRadius: 28, padding: 20, shadowColor: "#16210F", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  place: { flex: 1, fontSize: 16, fontWeight: "600" },
  tempRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  temp: { fontSize: 54, fontWeight: "700", lineHeight: 64, letterSpacing: -1.5 },
  unit: { fontSize: 24, fontWeight: "600", marginTop: 8, marginLeft: 2 },
  hl: { fontSize: 14, color: colors.muted },
  sky: { fontSize: 14, color: colors.muted, marginTop: -2 },
  dashed: { borderBottomWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineStrong, marginVertical: 16 },
  metrics: { flexDirection: "row", gap: 8 },
  hint: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16, borderRadius: 16, backgroundColor: colors.brand50, paddingHorizontal: 12, paddingVertical: 10 },
  hintText: { flex: 1, fontSize: 14, color: colors.forest, fontWeight: "500" },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, minWidth: 0, alignItems: "center", gap: 8, paddingVertical: 14, borderRadius: 20, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line },
  tileIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 14, fontWeight: "600" },
  sectionRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  more: { color: colors.forest, fontSize: 15, fontWeight: "700" },
  link: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.subtle, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.leaf },
  next: { backgroundColor: colors.canvas, borderRadius: 24, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  artTop: { position: "absolute", top: 10, left: 10, right: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  artBottom: { position: "absolute", left: 10, right: 10, bottom: 10, flexDirection: "row", gap: 6, flexWrap: "wrap" },
  badge: { backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 13, fontWeight: "700", color: colors.ink },
  kindPill: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  kindText: { fontSize: 13, fontWeight: "600" },
  card: { width: 200, backgroundColor: colors.canvas, borderRadius: 20, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  kindRound: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  outbox: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.warningBg, paddingHorizontal: 14, paddingVertical: 10 },
  outboxText: { flex: 1, fontSize: 14, fontWeight: "500" },
  outboxGo: { fontSize: 14, fontWeight: "600" },
  h2: { fontSize: 18, fontWeight: "600" },
  half: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, borderRadius: 18, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12 },
  halfText: { fontSize: 15, fontWeight: "600", color: colors.forest },
  primary: { flex: 1, height: 56, borderRadius: 16, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  square: { width: 52, height: 56, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  linkText: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.forest },
  draft: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: radius.lg, backgroundColor: colors.brand50, padding: 14 },
  helpHead: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 8, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  helpRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, borderTopWidth: 1, borderTopColor: colors.line },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});
