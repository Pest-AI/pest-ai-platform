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
import { ArrowRight, Bell, CalendarCheck2, Menu, LocateOff, Bug, Check, ChevronDown, ClipboardCheck, CloudUpload, Footprints, Inbox, ListChecks, LocateFixed, MapPin, MapPinned, Mic, Navigation, Phone, ScanLine, Search, Sprout, TriangleAlert } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Initials, Panel } from "@/components/agent-ui";
import { ShortcutArt, SkyArt, SunArc } from "@/components/home-art";
import { setHelpCount } from "@/components/bottom-nav";
import { AgentMenu } from "@/components/agent-menu";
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
import { pageColumn, NAV_CLEARANCE } from "@/lib/layout";
import { usePosition } from "@/lib/position";
import { cachedGet } from "@/lib/offline-cache";
import { useOutbox } from "@/lib/outbox";
import { degrees, greeting, hourText, skyOf, sprayHint, sunProgress, sunTimes, todayWeather } from "@/lib/home-weather";
import { type LocateError, type LocationPermission, agentWeather, askLocation, lastLocateError, locationPermission, weatherCell } from "@/lib/weather-position";
import { ParcelView } from "@/components/parcel-view";
import { classOf, formatIndex, useVegetation } from "@/lib/vegetation";
import { photoFor } from "@/lib/crop-photos";
import { freshness } from "@/lib/parcel-cache";
import type { HelpRequest } from "@/lib/producer";
import { type Priority, buildRound, targetPath, tourKey, visitsToday } from "@/lib/round";
import { visitRoute } from "@/lib/routes";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { store } from "@/lib/storage";
import { tourUrl } from "@/lib/tour";
import { colors } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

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
  const [menuOpen, setMenuOpen] = useState(false);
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

  // Météo à la position de l'agent (sinon parcelle de la prochaine visite, sinon première parcelle).
  const fallbackParcel = next?.parcel?.id ?? snapshot?.parcels[0]?.id ?? null;
  const [wxData, setWxData] = useState<Awaited<ReturnType<typeof agentWeather>>>(null);
  const [wxLoading, setWxLoading] = useState(true);
  // Localisation : fenêtre qui explique et lance la demande ; si refusée, bouton sur la carte météo.
  const [loc, setLoc] = useState<LocationPermission | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [wxKey, setWxKey] = useState(0);
  const [locError, setLocError] = useState<LocateError | null>(null);
  useEffect(() => {
    let alive = true;
    void locationPermission().then(async (state) => {
      if (!alive) return;
      setLoc(state);
      // Une fois par jour au plus, tant que l'agent n'a ni accepté ni refusé.
      // Position déjà obtenue une fois : l'accord est donné, même si le navigateur (iPhone,
      // app installée) continue de répondre « prompt ».
      if (state === "prompt" && (await weatherCell()) === null && (await store.get(LOC_LATER).catch(() => null)) !== todayIso()) setLocOpen(true);
    });
    // Le navigateur prévient quand l'accord change (réglages du site).
    let status: PermissionStatus | null = null;
    const onChange = () => {
      if (!status) return;
      setLoc(status.state === "granted" || status.state === "denied" ? status.state : "prompt");
      if (status.state === "granted") setWxKey((k) => k + 1);
    };
    if (typeof navigator !== "undefined" && navigator.permissions) {
      void navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((s) => {
          status = s;
          s.addEventListener("change", onChange);
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
      status?.removeEventListener("change", onChange);
    };
  }, []);
  const activate = async () => {
    setLocBusy(true);
    const cell = await askLocation();
    setLocBusy(false);
    setLocError(lastLocateError());
    const state = await locationPermission();
    setLoc(cell ? "granted" : lastLocateError() === "denied" ? "denied" : state);
    if (cell) {
      setLocOpen(false);
      setWxKey((k) => k + 1);
    }
  };
  const later = () => {
    setLocOpen(false);
    void store.set(LOC_LATER, todayIso()).catch(() => undefined);
  };
  const vegetation = useVegetation(workspace);
  const parcelOf = (r: Priority) => (r.parcel?.id ? snapshot?.parcels.find((p) => p.id === r.parcel?.id) : undefined);
  const ndviBadge = (r: Priority) => {
    const row = r.parcel?.id ? vegetation.byParcel[r.parcel.id] : undefined;
    if (!row || row.ndvi_mean === null) return null;
    const c = classOf("ndvi", row.ndvi_mean);
    return (
      <View style={styles.ndvi}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c?.color ?? "#999" }} />
        <T style={styles.badgeText}>{`NDVI ${formatIndex(row.ndvi_mean)}`}</T>
      </View>
    );
  };
  useEffect(() => {
    if (!workspace) return;
    let alive = true;
    setWxLoading(true);
    void agentWeather(api, workspace, fallbackParcel)
      .then((r) => {
        if (!alive) return;
        setWxData(r);
        setLocError(lastLocateError());
      })
      .catch(() => alive && setWxData(null))
      .finally(() => alive && setWxLoading(false));
    return () => {
      alive = false;
    };
  }, [workspace, fallbackParcel, wxKey]);
  const wx = todayWeather(wxData?.weather, todayIso());
  const hint = wx ? sprayHint(wx) : null;
  const sun = wxData?.cell ? sunTimes(wxData.cell.lat, wxData.cell.lon, new Date()) : null;
  const nowDate = new Date();
  const night = sun ? nowDate < sun.sunrise || nowDate > sun.sunset : false;
  const place = wxData?.here
    ? wxData.place
    : wxData
      ? (next?.parcel?.local_name ?? snapshot?.parcels.find((p) => p.id === fallbackParcel)?.local_name ?? org?.name ?? "Ma zone")
      : (org?.name ?? "Ma zone");

  const shortcuts = [
    { key: "visit" as const, label: "Visite", go: () => router.push(visitRoute()), need: "visits.create" },
    { key: "enrol" as const, label: "Enrôler", go: () => router.push("/producteurs/nouveau"), need: "producers.create" },
    { key: "diag" as const, label: "Diagnostic", go: () => router.push("/diagnostic/nouveau"), need: "diagnostics.request" },
    { key: "weigh" as const, label: "Pesée", go: () => router.push("/pesee"), need: "crop_cycles.manage" },
  ].filter((t) => can(t.need));
  const actionLabel = (r: Priority) =>
    r.parcel && can("visits.create") && (r.kind === "parcel" || r.kind === "itinerary")
      ? "Démarrer la visite"
      : r.kind === "diagnostic"
        ? "Voir le diagnostic"
        : r.kind === "help"
          ? "Répondre"
          : "Ouvrir";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: NAV_CLEARANCE }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <View style={[styles.hero, { paddingTop: insets.top + 22 }]}>
        <StatusLight />
        <View style={[pageColumn, { paddingHorizontal: 22, gap: 22 }]}>
          <View style={styles.headRow}>
            <Pressable onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="Ouvrir le menu" hitSlop={6} style={styles.bell}>
              <Menu size={24} color="#fff" strokeWidth={1.9} />
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => router.push("/notifications")} accessibilityRole="button" accessibilityLabel={unread ? `Notifications : ${unread} nouvelles` : "Notifications"} hitSlop={6} style={styles.bell}>
              <Bell size={22} color="#fff" strokeWidth={1.8} />
              {unread ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="Mon compte" style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.85 }]}>
              <Initials text={initialsOf(me?.first_name ?? "", me?.last_name ?? "")} gold size={50} />
            </Pressable>
          </View>
          <View>
            <View style={{ minWidth: 0 }}>
              <T style={styles.hello} numberOfLines={2} accessibilityRole="header">
                {`${greeting(nowDate.getHours())}, `}
                <T style={styles.helloName}>{me?.first_name || "agent"}</T>
              </T>
              <Pressable onPress={() => router.push("/agenda")} accessibilityRole="button" accessibilityLabel="Ouvrir mon agenda" style={styles.dateRow} hitSlop={6}>
                <T style={styles.date} numberOfLines={1}>
                  {longDate()}
                </T>
                <ChevronDown size={18} color={colors.onForestMuted} strokeWidth={1.8} />
              </Pressable>
            </View>
          </View>

          <View style={styles.search}>
            <Pressable onPress={() => router.push("/producteurs")} accessibilityRole="search" accessibilityLabel="Chercher un producteur ou une parcelle" style={styles.searchHit}>
              <Search size={22} color={colors.onForestMuted} strokeWidth={1.8} />
              <T style={styles.searchText} numberOfLines={1}>
                Chercher ici…
              </T>
            </Pressable>
            {can("parcels.view") ? (
              <Pressable onPress={() => router.push("/scanner")} accessibilityRole="button" accessibilityLabel="Scanner un QR code AgroID" hitSlop={8} style={styles.scan}>
                <ScanLine size={22} color={colors.onForestMuted} strokeWidth={1.8} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View style={[pageColumn, { paddingHorizontal: 20, marginTop: -96, gap: 22 }]}>
        <View style={styles.weather}>
          <View style={styles.placeRow}>
            {wxData?.here ? <MapPinned size={20} color={colors.ink} strokeWidth={1.8} /> : <MapPin size={20} color={colors.ink} strokeWidth={1.8} />}
            <T style={styles.place} numberOfLines={1}>
              {place}
            </T>
          </View>
          {(loc === "prompt" && !wxData?.here) || loc === "denied" ? (
            <Pressable onPress={() => setLocOpen(true)} accessibilityRole="button" style={({ pressed }) => [styles.locRow, pressed && { opacity: 0.85 }]}>
              <LocateOff size={18} color={colors.warning} strokeWidth={2} />
              <T style={styles.locText} numberOfLines={2}>
                {wxData && !wxData.here ? "Météo de la parcelle : votre position n'est pas activée." : "Votre position n'est pas activée."}
              </T>
              <T style={styles.locGo}>Activer</T>
            </Pressable>
          ) : locError && wxData && !wxData.here ? (
            <Pressable onPress={() => setWxKey((k) => k + 1)} accessibilityRole="button" style={({ pressed }) => [styles.locRow, pressed && { opacity: 0.85 }]}>
              <LocateOff size={18} color={colors.warning} strokeWidth={2} />
              <T style={styles.locText} numberOfLines={2}>
                Météo de la parcelle : votre position est introuvable pour le moment.
              </T>
              <T style={styles.locGo}>Réessayer</T>
            </Pressable>
          ) : null}
          {wx ? (
            <>
              <View style={styles.tempRow}>
                <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                  <T style={styles.temp}>{degrees(wx.temp)}</T>
                  <T style={styles.unit}>°C</T>
                </View>
                <View style={{ gap: 4, marginLeft: 16, marginTop: 4 }}>
                  <T style={styles.hl}>{`Max : ${wx.high === null ? "—" : `${Math.round(wx.high)}°C`}`}</T>
                  <T style={styles.hl}>{`Min : ${wx.low === null ? "—" : `${Math.round(wx.low)}°C`}`}</T>
                </View>
                <View style={{ flex: 1 }} />
                <SkyArt sky={skyOf(wx)} night={night} size={96} />
              </View>
              <View style={styles.dashed} />
              <View style={styles.metrics}>
                <Metric label="Humidité" value={wx.humidity === null ? "—" : `${Math.round(wx.humidity)} %`} />
                <Metric label="Pluie" value={wx.rainMm === null ? "—" : `${String(Math.round(wx.rainMm * 10) / 10).replace(".", ",")} mm`} />
                <Metric label="Risque" value={wx.rainChance === null ? "—" : `${wx.rainChance} %`} />
                <Metric label="Vent" value={wx.wind === null ? "—" : `${Math.round(wx.wind)} km/h`} />
              </View>
              {sun ? (
                <View style={styles.sunRow} accessible accessibilityLabel={`Lever du soleil ${hourText(sun.sunrise)}, coucher ${hourText(sun.sunset)}`}>
                  <View>
                    <T style={styles.sunTime}>{hourText(sun.sunrise)}</T>
                    <T style={styles.sunLabel}>Lever</T>
                  </View>
                  <View style={{ flex: 1, alignItems: "center", paddingHorizontal: 6 }}>
                    <SunArc progress={sunProgress(nowDate, sun)} width={150} height={52} />
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <T style={styles.sunTime}>{hourText(sun.sunset)}</T>
                    <T style={styles.sunLabel}>Coucher</T>
                  </View>
                </View>
              ) : null}
              {hint ? (
                <View style={[styles.hint, !hint.ok && { backgroundColor: colors.warningBg }]}>
                  <Sprout size={18} color={hint.ok ? colors.forest : colors.warning} strokeWidth={1.9} />
                  <T style={[styles.hintText, !hint.ok && { color: colors.warning }]}>{hint.text}</T>
                </View>
              ) : null}
            </>
          ) : (
            <T style={{ color: colors.muted, fontSize: 15, marginTop: 12 }}>
              {wxLoading ? "Météo en cours de chargement…" : locError && locError !== "denied" ? "Position introuvable : activez la localisation (GPS) du téléphone ou sortez à découvert, puis touchez « Réessayer »." : loc === "granted" ? "Météo indisponible : réessayez avec du réseau." : "Activez votre position pour voir la météo là où vous êtes."}
            </T>
          )}
          {!wx && !wxLoading && loc === "granted" ? (
            <Pressable onPress={() => setWxKey((k) => k + 1)} accessibilityRole="button" style={({ pressed }) => [styles.retry, pressed && { opacity: 0.85 }]}>
              <LocateFixed size={18} color={colors.forest} strokeWidth={2} />
              <T style={{ color: colors.forest, fontSize: 15, fontWeight: "600" }}>Réessayer</T>
            </Pressable>
          ) : null}
        </View>

        {shortcuts.length ? (
          <View style={{ gap: 14 }}>
            <T style={styles.h2}>Raccourcis</T>
            <View style={styles.tiles}>
              {shortcuts.map((t) => (
                <Pressable key={t.key} onPress={t.go} accessibilityRole="button" accessibilityLabel={t.label} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
                  <ShortcutArt kind={t.key} size={44} />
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

        <View style={{ gap: 14 }}>
          <View style={styles.sectionRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.h2}>Ma tournée du jour</T>
              <T style={{ fontSize: 14, color: colors.muted }}>
                {round.total ? `${round.done} visite${round.done > 1 ? "s" : ""} faite${round.done > 1 ? "s" : ""} sur ${round.total}` : "Aucune visite choisie"}
              </T>
            </View>
            <Pressable onPress={() => router.push("/priorites")} accessibilityRole="button" accessibilityLabel="Voir et modifier ma tournée" hitSlop={8}>
              <T style={styles.more}>{round.total ? "Tout voir" : "Choisir"}</T>
            </Pressable>
          </View>

          {next ? (
            <View style={styles.next}>
              <Pressable onPress={() => router.push(targetPath(next) as never)} accessibilityRole="button" accessibilityLabel={`Prochaine visite : ${name(next)}, ${next.reason}`}>
                <ParcelView parcel={parcelOf(next)} fallback={photoFor(`${next.reason} ${next.parcel?.local_name ?? ""}`, 0)} height={170} radius={20}>
                  <View style={styles.photoTop}>
                    <View style={styles.badge}>
                      <T style={styles.badgeText}>{`Prochaine · n° ${round.done + 1}`}</T>
                    </View>
                    {next.level === "critical" ? (
                      <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                        <T style={[styles.badgeText, { color: "#fff" }]}>Urgent</T>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.photoBottom}>{ndviBadge(next)}</View>
                </ParcelView>
              </Pressable>
              <View style={{ paddingHorizontal: 4, paddingTop: 14, gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T style={{ fontSize: 20, fontWeight: "600" }} numberOfLines={1}>
                      {name(next)}
                    </T>
                    <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={2}>
                      {[next.parcel?.local_name && next.producer_name ? next.parcel.local_name : null, next.reason, where(next)].filter(Boolean).join(" · ")}
                    </T>
                  </View>
                  <View style={[styles.kindRound, { backgroundColor: kindOf(next).bg }]}>
                    {(() => {
                      const K = kindOf(next);
                      return <K.Icon size={20} color={K.fg} strokeWidth={2} />;
                    })()}
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable onPress={() => start(next)} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]}>
                    <ClipboardCheck size={20} color="#fff" strokeWidth={2} />
                    <T style={{ color: "#fff", fontSize: 16, fontWeight: "600", flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit>
                      {actionLabel(next)}
                    </T>
                  </Pressable>
                  {next.producer_phone ? (
                    <Pressable onPress={() => call(next)} accessibilityRole="button" accessibilityLabel={`Appeler ${name(next)}`} style={({ pressed }) => [styles.square, pressed && { opacity: 0.85 }]}>
                      <Phone size={22} color={colors.forest} strokeWidth={1.9} />
                    </Pressable>
                  ) : null}
                  {next.parcel?.centroid ? (
                    <Pressable onPress={() => route(next)} accessibilityRole="button" accessibilityLabel="Itinéraire vers la parcelle" style={({ pressed }) => [styles.square, pressed && { opacity: 0.85 }]}>
                      <Navigation size={22} color={colors.forest} strokeWidth={1.9} />
                    </Pressable>
                  ) : null}
                  {!where(next) && next.parcel?.centroid ? (
                    <Pressable onPress={locate} accessibilityRole="button" accessibilityLabel="Calculer la distance" style={({ pressed }) => [styles.square, pressed && { opacity: 0.85 }]}>
                      <LocateFixed size={22} color={colors.forest} strokeWidth={1.9} />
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

          {rest.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
              {rest.slice(0, 6).map((r, i) => {
                const K = kindOf(r);
                return (
                  <Pressable key={r.id} onPress={() => router.push(targetPath(r) as never)} accessibilityRole="button" accessibilityLabel={`${name(r)} : ${K.label}, ${r.reason}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
                    <ParcelView parcel={parcelOf(r)} fallback={photoFor(`${r.reason} ${r.parcel?.local_name ?? ""}`, i + 1)} height={112} radius={16}>
                      <View style={styles.photoTop}>
                        <View style={styles.badge}>
                          <T style={styles.badgeText}>{`n° ${round.done + 2 + i}`}</T>
                        </View>
                        <View style={[styles.kindRoundSmall, { backgroundColor: K.bg }]}>
                          <K.Icon size={15} color={K.fg} strokeWidth={2.2} />
                        </View>
                      </View>
                      <View style={styles.photoBottom}>{ndviBadge(r)}</View>
                    </ParcelView>
                    <View style={{ paddingHorizontal: 4, paddingTop: 10, gap: 2 }}>
                      <T style={{ fontSize: 15, fontWeight: "600" }} numberOfLines={1}>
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
          ) : null}
        </View>

        {answered && can("diagnostics.view") ? (
          <Pressable onPress={() => router.push("/diagnostic")} accessibilityRole="button" style={({ pressed }) => [styles.outbox, { backgroundColor: colors.infoBg }, pressed && { opacity: 0.85 }]}>
            <Bug size={20} color={colors.info} />
            <T style={[styles.outboxText, { color: colors.info }]} numberOfLines={2}>
              {`${answered} diagnostic${answered > 1 ? "s" : ""} avec la réponse de l'agronome`}
            </T>
            <T style={[styles.outboxGo, { color: colors.info }]}>Voir</T>
          </Pressable>
        ) : null}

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

        {can("visits.view") ? (
          <Pressable onPress={() => router.push("/programme")} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
            <CalendarCheck2 size={20} color={colors.forest} />
            <T style={styles.linkText}>Mon programme de campagne</T>
            <ArrowRight size={18} color={colors.forest} />
          </Pressable>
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
      <Modal visible={locOpen} transparent animationType="fade" onRequestClose={later}>
        <View style={styles.scrim}>
          <View style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.sheetIcon}>
              <MapPinned size={30} color={colors.forest} strokeWidth={1.9} />
            </View>
            <T style={styles.sheetTitle} accessibilityRole="header">
              {loc === "denied" ? "La position est bloquée" : "Activer votre position"}
            </T>
            <T style={styles.sheetText}>
              {loc === "denied"
                ? "Le navigateur a refusé l'accès à votre position. Touchez le cadenas à côté de l'adresse en haut de l'écran, ouvrez « Autorisations » puis autorisez la position. Revenez ensuite ici."
                : "PEST AI s'en sert pour la météo là où vous êtes et la distance jusqu'aux parcelles. Seule une zone d'environ 10 km est envoyée pour la météo."}
            </T>
            {loc === "denied" ? (
              <Pressable onPress={() => void activate()} accessibilityRole="button" style={({ pressed }) => [styles.sheetBtn, pressed && { opacity: 0.9 }]}>
                <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>{locBusy ? "Vérification…" : "J'ai autorisé, réessayer"}</T>
              </Pressable>
            ) : (
              <Pressable onPress={() => void activate()} disabled={locBusy} accessibilityRole="button" style={({ pressed }) => [styles.sheetBtn, pressed && { opacity: 0.9 }]}>
                <LocateFixed size={20} color="#fff" strokeWidth={2} />
                <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>{locBusy ? "En attente du téléphone…" : "Activer ma position"}</T>
              </Pressable>
            )}
            <Pressable onPress={later} accessibilityRole="button" style={{ alignItems: "center", paddingVertical: 10 }} hitSlop={6}>
              <T style={{ color: colors.muted, fontSize: 15 }}>Plus tard</T>
            </Pressable>
          </View>
        </View>
      </Modal>
      <AgentMenu open={menuOpen} onClose={() => setMenuOpen(false)} unread={unread} help={help?.length ?? 0} waiting={waiting + problems} />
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

const LOC_LATER = "pest.home.location-later";

const styles = StyleSheet.create({
  retry: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 44, borderRadius: 22, backgroundColor: colors.brand50, marginTop: 12 },
  locRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, borderRadius: 14, backgroundColor: colors.warningBg, paddingHorizontal: 12, paddingVertical: 10 },
  locText: { flex: 1, fontSize: 14, color: colors.ink },
  locGo: { fontSize: 15, fontWeight: "600", color: colors.forest },
  photoBottom: { position: "absolute", left: 10, bottom: 10, flexDirection: "row" },
  ndvi: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  scrim: { flex: 1, backgroundColor: "rgba(17,24,20,0.45)", alignItems: "center", justifyContent: "center", padding: 24 },
  sheet: { width: "100%", maxWidth: 420, backgroundColor: colors.canvas, borderRadius: 28, padding: 24, gap: 14 },
  sheetIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  sheetTitle: { fontSize: 22, fontWeight: "600" },
  sheetBtn: { height: 54, borderRadius: 27, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, marginTop: 4 },
  sheetText: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  kindRoundSmall: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardPhoto: { height: 112, borderRadius: 16, overflow: "hidden" },
  photoTop: { position: "absolute", top: 10, left: 10, right: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  photo: { height: 170, borderRadius: 20, overflow: "hidden" },
  sunLabel: { fontSize: 14, color: colors.muted, fontWeight: "300", marginTop: 2 },
  sunTime: { fontSize: 16, fontWeight: "500" },
  sunRow: { flexDirection: "row", alignItems: "flex-end", marginTop: 18 },
  hero: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingBottom: 124 },
  hello: { color: "#E8F5EE", fontSize: 28, fontWeight: "300", lineHeight: 36 },
  helloName: { color: "#fff", fontSize: 28, fontWeight: "600", lineHeight: 36 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, alignSelf: "flex-start" },
  date: { color: colors.onForestMuted, fontSize: 17, fontWeight: "300" },
  bell: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.10)", alignItems: "center", justifyContent: "center" },
  bellDot: { position: "absolute", top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.forest },
  avatar: { borderRadius: 30, borderWidth: 2, borderColor: "rgba(255,255,255,0.35)" },
  search: { flexDirection: "row", alignItems: "center", height: 58, borderRadius: 29, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.30)", paddingLeft: 20, paddingRight: 10 },
  searchHit: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: "100%" },
  searchText: { flex: 1, color: colors.onForestMuted, fontSize: 17, fontWeight: "300" },
  scan: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  weather: { backgroundColor: colors.canvas, borderRadius: 32, paddingHorizontal: 22, paddingVertical: 22, shadowColor: "#1B1D1C", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  place: { flex: 1, fontSize: 17, fontWeight: "400" },
  tempRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  temp: { fontSize: 60, fontWeight: "500", lineHeight: 68, letterSpacing: -2 },
  unit: { fontSize: 28, fontWeight: "400", marginTop: 6, marginLeft: 2 },
  hl: { fontSize: 15, color: colors.muted, fontWeight: "300" },
  sky: { fontSize: 14, color: colors.muted, marginTop: -2 },
  dashed: { borderBottomWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineStrong, marginTop: 14, marginBottom: 16 },
  metrics: { flexDirection: "row", gap: 8 },
  hint: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18, borderRadius: 16, backgroundColor: colors.brand50, paddingHorizontal: 14, paddingVertical: 11 },
  hintText: { flex: 1, fontSize: 14, color: colors.forest, fontWeight: "400" },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, minWidth: 0, alignItems: "center", gap: 10, paddingVertical: 16, borderRadius: 20, backgroundColor: colors.canvas, shadowColor: "#1B1D1C", shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  tileIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 15, fontWeight: "400" },
  sectionRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  more: { color: colors.forest, fontSize: 15, fontWeight: "400" },
  link: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.canvas, paddingHorizontal: 14, shadowColor: "#1B1D1C", shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  next: { backgroundColor: colors.canvas, borderRadius: 26, padding: 10, paddingBottom: 14, shadowColor: "#1B1D1C", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  badge: { backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  card: { width: 208, backgroundColor: colors.canvas, borderRadius: 22, padding: 8, paddingBottom: 12, shadowColor: "#1B1D1C", shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  kindRound: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  outbox: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderRadius: 18, backgroundColor: colors.warningBg, paddingHorizontal: 14, paddingVertical: 10 },
  outboxText: { flex: 1, fontSize: 14, fontWeight: "500" },
  outboxGo: { fontSize: 14, fontWeight: "600" },
  h2: { fontSize: 21, fontWeight: "500" },
  primary: { flex: 1, height: 54, borderRadius: 27, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14 },
  square: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  linkText: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.forest },
  draft: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, backgroundColor: colors.brand50, padding: 14 },
  helpHead: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 8, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  helpRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, borderTopWidth: 1, borderTopColor: colors.line },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
});
