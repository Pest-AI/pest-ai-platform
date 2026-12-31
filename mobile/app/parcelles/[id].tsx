import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, ChevronRight, ClipboardCheck, CloudOff, Fingerprint, MapPin, Navigation, Phone, QrCode as QrIcon, TriangleAlert, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle as Ring } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelMedia, ParcelVisits } from "@/components/parcel-field";
import { ParcelMap } from "@/components/parcel-map";
import { QrCode } from "@/components/qr-code";
import { Alert, StatusPill, T, initialsOf } from "@/components/ui";
import { FieldArt, type FieldArtKind } from "@/components/home-art";
import { Pill } from "@/components/agent-ui";
import { CardHead, EmptyLine, HeadLink, KeyValue, SheetButton, SheetCard } from "@/components/sheet-ui";
import { classOf, cropPalette, formatIndex } from "@/lib/vegetation";
import { useVegetation } from "@/lib/vegetation";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { CommunePicker } from "@/components/commune-picker";
import { SoilAssessmentCard } from "@/components/soil-assessment";
import { type ParcelWeather, WeatherCard } from "@/components/weather-card";
import { cachedGet } from "@/lib/offline-cache";
import { CYCLE_STATUS } from "@/lib/agriculture";
import { formatArea } from "@/lib/geo";
import { agroidUrl } from "@/lib/qr";
import { CAPTURE_LABELS, PARCEL_STATUS_LABELS, STATUS_TONES, VALIDATION_LABELS } from "@/lib/parcel-labels";
import { type CachedParcel, freshness, loadSnapshot } from "@/lib/parcel-cache";
import { useSession } from "@/lib/session";
import { useTodayRound } from "@/lib/use-round";
import { canWeigh } from "@/lib/weighing";
import { kindOf } from "@/components/priority-kind";
import { formatSoilValue } from "@/lib/soil";
import { FIELD_LABELS, SOIL_FIELDS, WATER_FIELDS, labelOf, useSiteReferentials } from "@/lib/site";
import type { components } from "@/lib/schema";
import { formColumn } from "@/lib/layout";
import { colors, shadow } from "@/theme";

type Detail = components["schemas"]["ParcelDetail"];
type CycleRow = components["schemas"]["CropCycle"];

/** Fiche parcelle : copie locale (hors ligne) complétée par l'API quand le réseau est là. */
export default function ParcelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cached, setCached] = useState<CachedParcel | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [cycles, setCycles] = useState<CycleRow[] | null>(null);
  const [perms, setPerms] = useState<string[]>([]);
  const [weather, setWeather] = useState<{ data: ParcelWeather; offline: boolean } | null>(null);
  const refs = useSiteReferentials(workspace);

  useEffect(() => {
    if (!workspace || !id) return;
    let cancelled = false;
    void (async () => {
      const snapshot = await loadSnapshot(workspace);
      if (!cancelled && snapshot) {
        setCached(snapshot.parcels.find((p) => p.id === id) ?? null);
        setSyncedAt(snapshot.synced_at);
      }
      try {
        // Fiche, droits et cycles gardés sur le téléphone : la fiche reste utilisable hors ligne.
        const { data, offline: fromCopy } = await cachedGet<Detail>(api, `/api/v1/parcels/${id}/`, { workspace });
        if (!cancelled) {
          setDetail(data);
          setOffline(fromCopy);
        }
        const [context, list, meteo] = await Promise.all([
          cachedGet<{ permissions: string[] }>(api, "/api/v1/workspace/", { workspace }).catch(() => null),
          cachedGet<{ results: CycleRow[] }>(api, "/api/v1/crop-cycles/", { workspace, query: { parcel: id } }).catch(() => null),
          cachedGet<ParcelWeather>(api, `/api/v1/parcels/${id}/weather/`, { workspace }).catch(() => null),
        ]);
        if (!cancelled) {
          setPerms(context?.data.permissions ?? []);
          setCycles(list ? list.data.results : null);
          if (meteo) setWeather({ data: meteo.data, offline: meteo.offline });
        }
      } catch (e) {
        if (e instanceof SessionExpiredError) return expire();
        if (cancelled) return;
        if (e instanceof NetworkError) setOffline(true);
        else if (e instanceof ApiError && e.status === 404) setError("Cette parcelle n'est pas (ou plus) suivie par votre espace.");
        else setError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspace, id, expire, reload]);

  // Retour des écrans « Sol, eau et accès » ou « Mesurer le sol » : fiche rechargée.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setReload((r) => r + 1);
    }, []),
  );

  // App agent V2 : ce qui est attendu aujourd'hui sur cette parcelle, dit en clair en haut de la fiche.
  const { rows: todayRows } = useTodayRound(workspace);
  const prio = todayRows?.find((r) => r.parcel?.id === id) ?? null;
  const vegetation = useVegetation(workspace);
  const [qrOpen, setQrOpen] = useState(false);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const agroid = detail?.agroid ?? cached?.agroid ?? null;
  const name = detail?.local_name ?? cached?.local_name ?? "";
  const parcelStatus = detail?.status ?? cached?.status ?? "";
  const area = detail?.current_area_m2 ?? cached?.area_m2 ?? null;
  const centroid = (detail?.centroid as [number, number] | null | undefined) ?? cached?.centroid ?? null;
  const geometry = cached?.geometry ?? (detail?.current_geometry?.geometry as CachedParcel["geometry"]) ?? null;
  const validation = detail?.current_geometry?.validation;
  const operators = detail?.operators ?? [];
  const owners = detail?.owners ?? [];
  const site = detail?.site_profile ?? null;
  const completeness = detail?.completeness ?? null;
  const canEdit = detail?.access === "manage";
  const canAddUnit = canEdit && (perms.includes("parcels.create") || perms.includes("personal.parcels.manage"));
  const canStartCycle = perms.includes("crop_cycles.manage") || perms.includes("personal.crop_cycles.manage");
  const units = detail?.units ?? [];
  const siteLines = site
    ? [...WATER_FIELDS, ...SOIL_FIELDS]
        .filter((f) => (site as Record<string, unknown>)[f])
        .map((f) => [FIELD_LABELS[f] ?? f, labelOf(refs, f, (site as Record<string, string>)[f])] as const)
    : [];

  // Prochaine information à compléter, quand un écran de saisie existe pour elle.
  const missing = completeness?.blocks.filter((b) => !b.done).map((b) => b.key) ?? [];
  const nextStep: NextStep | null =
    canEdit && (missing.includes("water") || missing.includes("soil"))
      ? { label: "Compléter sol et eau", go: () => router.push({ pathname: "/parcelles/site", params: { id: id ?? "", agroid: agroid ?? "" } }) }
      : canStartCycle && missing.includes("cycle") && parcelStatus !== "retired"
        ? { label: "Démarrer un cycle", go: () => router.push({ pathname: "/cycles/nouveau", params: { parcelle: id ?? "" } }) }
        : null;

  // Actions de terrain (lot 19B, maquette « Fiche parcelle ») : les écrans existants, à un toucher.
  const has = (...codes: string[]) => codes.some((c) => perms.includes(c));
  const open = parcelStatus !== "retired";
  const actions = [
    open && has("visits.create") ? { label: "Visite", art: "visit" as const, go: () => router.push({ pathname: "/visites/nouvelle", params: { parcelle: id ?? "" } }) } : null,
    open && has("diagnostics.request", "personal.diagnostics.request")
      ? { label: "Diagnostic", art: "diag" as const, go: () => router.push({ pathname: "/diagnostic/nouveau", params: { parcelle: id ?? "" } }) }
      : null,
    canEdit && open ? { label: "Sol", art: "soil" as const, go: () => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", agroid: agroid ?? "", nom: name ?? "" } }) } : null,
    canStartCycle && open && (cycles ?? []).some((c) => canWeigh(c.status) && !c.is_archived)
      ? { label: "Pesée", art: "weigh" as const, go: () => router.push({ pathname: "/pesee", params: { parcelle: id ?? "" } }) }
      : null,
    canStartCycle ? { label: "Étapes", art: "route" as const, go: () => router.push({ pathname: "/itineraire", params: { parcelle: id ?? "" } }) } : null,
  ].filter(Boolean) as { label: string; art: FieldArtKind; go: () => void }[];

  const directions = () => {
    if (!centroid) return;
    const [lon, lat] = centroid;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`);
  };

  const canVisit = open && has("visits.create");
  const veg = id ? vegetation.byParcel[id] : undefined;
  const ndviClass = classOf("ndvi", veg?.ndvi_mean ?? null);
  const running = (cycles ?? []).find((c) => c.status === "in_progress") ?? (cycles ?? []).find((c) => c.status === "planned") ?? null;
  const currentCrop = running?.crop.name_fr ?? veg?.crop ?? null;
  const palette = cropPalette((cycles ?? []).map((c) => c.crop.name_fr));
  const operatorName = operators.find((o) => o.operator_role === "primary")?.producer_name ?? operators[0]?.producer_name ?? cached?.operator_name ?? null;
  const phone = prio?.producer_phone ?? null;
  const call = () => phone && void Linking.openURL(`tel:${phone.replace(/\s/g, "")}`);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={[formColumn, { paddingBottom: insets.bottom + (canVisit ? 120 : 32) }]}>
        {/* Vue satellite de la parcelle */}
        <View>
          {geometry || centroid ? (
            <View style={{ height: 300 + insets.top }}>
              <ParcelMap
                parcels={[{ ...(cached as CachedParcel), id: id ?? "", status: parcelStatus, geometry, centroid }]}
                base="satellite"
                height={300 + insets.top}
                still
                tints={{ [id ?? ""]: "#FFD54F" }}
                creditOffset={60}
              />
            </View>
          ) : (
            <View style={{ height: 170 + insets.top, backgroundColor: colors.forest }} />
          )}
          <View style={[styles.floating, { top: insets.top + 12 }]}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={8} style={styles.roundButton}>
              <ArrowLeft size={22} color={colors.ink} />
            </Pressable>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {agroid ? (
                <Pressable onPress={() => setQrOpen(true)} accessibilityRole="button" accessibilityLabel="Afficher le QR code AgroID" hitSlop={6} style={styles.roundButton}>
                  <QrIcon size={20} color={colors.ink} />
                </Pressable>
              ) : null}
              {centroid ? (
                <Pressable onPress={directions} accessibilityRole="button" accessibilityLabel="Itinéraire vers la parcelle (Google Maps)" style={styles.pillButton}>
                  <Navigation size={17} color={colors.forest} />
                  <T style={{ color: colors.forest, fontWeight: "600", fontSize: 15 }}>Y aller</T>
                </Pressable>
              ) : null}
            </View>
          </View>
          {veg?.ndvi_mean !== null && veg?.ndvi_mean !== undefined ? (
            <View style={[styles.heroBadge, { bottom: 64 }]}>
              <View style={[styles.dot, { backgroundColor: ndviClass?.color ?? colors.muted }]} />
              <T style={{ fontSize: 14, fontWeight: "600" }}>{`NDVI ${formatIndex(veg.ndvi_mean)} · ${ndviClass?.label.toLowerCase() ?? ""}`}</T>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {loading && !cached ? (
            <View style={styles.identity}>
              <ActivityIndicator color={colors.forest} />
            </View>
          ) : error && !cached ? (
            <View style={styles.identity}>
              <Alert>{error}</Alert>
            </View>
          ) : (
            <>
              {/* Carte d'identité de la parcelle */}
              <View style={styles.identity}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={styles.agroid}>
                    <Fingerprint size={15} color={colors.gold} />
                    <T mono style={{ color: "#fff", fontSize: 14 }} selectable>
                      {agroid ?? "AgroID en attente"}
                    </T>
                  </View>
                  <View style={{ flex: 1 }} />
                  {parcelStatus ? <StatusPill tone={STATUS_TONES[parcelStatus] ?? "neutral"} label={PARCEL_STATUS_LABELS[parcelStatus] ?? parcelStatus} /> : null}
                </View>
                <View style={{ gap: 4 }}>
                  <T style={styles.name}>{name || "Parcelle sans nom"}</T>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <MapPin size={15} color={colors.muted} />
                    <T style={{ color: colors.muted, fontSize: 15, flex: 1 }} numberOfLines={1}>
                      {[detail?.commune?.name, operatorName].filter(Boolean).join(" · ") ||
                        (centroid ? `${centroid[1].toFixed(4)}° N, ${Math.abs(centroid[0]).toFixed(4)}° W` : "Position non relevée")}
                    </T>
                  </View>
                </View>
                <View style={styles.dashed} />
                <View style={styles.stats}>
                  <Stat label="Surface" value={formatArea(area)} />
                  <Stat label="Culture" value={currentCrop ?? "—"} dot={currentCrop ? (palette[currentCrop] ?? undefined) : undefined} />
                  <Stat label="NDVI" value={formatIndex(veg?.ndvi_mean)} dot={ndviClass?.color} />
                  <Stat label="Fiche" value={completeness ? `${completeness.percent} %` : "—"} />
                </View>
              </View>

              {prio ? (
                <View style={[styles.today, { backgroundColor: kindOf(prio).bg }]} accessible accessibilityLabel={`Aujourd'hui : ${kindOf(prio).label}, ${prio.reason}`}>
                  <View style={[styles.todayIcon, { backgroundColor: kindOf(prio).fg }]}>
                    {(() => {
                      const K = kindOf(prio);
                      return <K.Icon size={22} color="#fff" strokeWidth={2.2} />;
                    })()}
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={{ fontSize: 16, fontWeight: "600", color: kindOf(prio).fg }}>
                      {prio.level === "critical" ? `Urgent : ${kindOf(prio).label.toLowerCase()}` : `Aujourd'hui : ${kindOf(prio).label.toLowerCase()}`}
                    </T>
                    <T style={{ fontSize: 14, color: colors.ink }}>{prio.reason}</T>
                  </View>
                </View>
              ) : null}

              {actions.length ? (
                <View style={{ gap: 12 }}>
                  <T style={styles.h2}>Actions</T>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions} accessibilityRole="menu">
                    {actions.map((a) => (
                      <Pressable
                        key={a.label}
                        onPress={a.go}
                        accessibilityRole="button"
                        accessibilityLabel={a.label}
                        style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.97 }] }]}
                      >
                        <FieldArt kind={a.art} size={38} />
                        <T style={{ fontSize: 14, color: colors.ink }} numberOfLines={1}>
                          {a.label}
                        </T>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {offline ? (
                <View style={styles.offline}>
                  <CloudOff size={18} color={colors.warning} />
                  <T style={{ flex: 1, fontSize: 14, color: colors.warning }}>
                    {detail
                      ? "Hors ligne : fiche de la dernière consultation. Vos saisies partiront au retour du réseau."
                      : `Hors ligne : copie ${syncedAt ? `mise à jour ${freshness(syncedAt)}` : "locale"}. Ouvrez une fois la fiche avec du réseau pour pouvoir y saisir hors ligne.`}
                  </T>
                </View>
              ) : null}

              {completeness ? <Completeness completeness={completeness} next={nextStep} /> : null}

              {detail && cycles ? (
                <SheetCard>
                  <CardHead art="cycle" title="Cycles de culture" hint={cycles.length ? `${cycles.length} cycle${cycles.length > 1 ? "s" : ""}` : null} />
                  {cycles.length ? (
                    <View>
                      {cycles.slice(0, 8).map((c, i, list) => {
                        const st = CYCLE_STATUS[c.status] ?? { label: c.status, tone: "neutral" as const };
                        return (
                          <Pressable
                            key={c.id}
                            onPress={() => router.push({ pathname: "/cycles/[id]", params: { id: c.id } })}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.listRow, i < list.length - 1 && styles.listLine, pressed && { opacity: 0.7 }]}
                          >
                            <View style={[styles.cropBadge, { backgroundColor: palette[c.crop.name_fr] ?? colors.leaf }]}>
                              <T style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{c.crop.name_fr.slice(0, 1).toUpperCase()}</T>
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <T style={{ fontWeight: "600", fontSize: 16 }} numberOfLines={1}>
                                {c.crop.name_fr}
                                {c.cultivation_unit ? ` · ${c.cultivation_unit.code}` : ""}
                              </T>
                              <T style={{ fontSize: 14, color: colors.muted }} numberOfLines={1}>
                                {c.campaign?.name ?? "Hors campagne"}
                              </T>
                            </View>
                            <Pill tone={st.tone} label={st.label} />
                            <ChevronRight size={18} color={colors.muted} />
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <EmptyLine>Aucun cycle de culture.</EmptyLine>
                  )}
                  {canStartCycle && parcelStatus !== "retired" ? (
                    <View style={{ gap: 10 }}>
                      {cycles.some((c) => c.status === "planned" || c.status === "in_progress") ? (
                        <SheetButton label="Itinéraire : cocher les étapes" onPress={() => router.push({ pathname: "/itineraire", params: { parcelle: id ?? "" } })} />
                      ) : null}
                      <SheetButton label="Démarrer un cycle" tone="primary" onPress={() => router.push({ pathname: "/cycles/nouveau", params: { parcelle: id ?? "" } })} />
                    </View>
                  ) : null}
                </SheetCard>
              ) : null}

              {weather ? <WeatherCard weather={weather.data} offline={weather.offline} /> : null}

              {detail && workspace ? (
                <CommunePicker
                  workspace={workspace}
                  parcelId={id ?? ""}
                  agroid={detail.agroid ?? ""}
                  current={detail.commune ? { code: detail.commune.code, name: detail.commune.name, department: detail.commune.department } : null}
                  editable={canEdit}
                  onExpire={expire}
                  onSaved={() => setReload((n) => n + 1)}
                />
              ) : null}

              {detail ? (
                <SheetCard>
                  <CardHead
                    art="water"
                    title="Sol et eau"
                    hint={site?.scheme_name ?? null}
                    right={canEdit && site ? <HeadLink label="Modifier" onPress={() => router.push({ pathname: "/parcelles/site", params: { id: id ?? "", agroid: agroid ?? "" } })} /> : null}
                  />
                  {siteLines.length ? (
                    <View>
                      {siteLines.map(([label, value], i) => (
                        <KeyValue key={label} label={label} value={value} last={i === siteLines.length - 1} />
                      ))}
                    </View>
                  ) : (
                    <EmptyLine>Pas encore renseigné.</EmptyLine>
                  )}
                  {canEdit && !site ? (
                    <SheetButton label="Compléter sol et eau" onPress={() => router.push({ pathname: "/parcelles/site", params: { id: id ?? "", agroid: agroid ?? "" } })} />
                  ) : null}
                </SheetCard>
              ) : null}

              {detail ? (
                <SheetCard>
                  <CardHead
                    art="lab"
                    title="Mesures du sol"
                    hint={
                      detail.latest_soil_test
                        ? [
                            new Date(detail.latest_soil_test.measured_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
                            detail.latest_soil_test.depth_cm ? `sonde à ${detail.latest_soil_test.depth_cm} cm` : null,
                            detail.soil_test_count > 1 ? `${detail.soil_test_count} mesures` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : null
                    }
                  />
                  {detail.latest_soil_test ? (
                    <>
                      <View style={styles.measures}>
                        {detail.latest_soil_test.values.map((v) => (
                          <View key={v.parameter} style={[styles.measure, v.unusual && { backgroundColor: colors.warningBg }]}>
                            <T style={{ fontSize: 13, color: v.unusual ? colors.warning : colors.muted }} numberOfLines={1}>
                              {v.label}
                            </T>
                            <T style={{ fontSize: 18, fontWeight: "600" }}>{formatSoilValue(v.value, v.unit)}</T>
                          </View>
                        ))}
                      </View>
                      {detail.latest_soil_test.values.some((v) => v.unusual) ? (
                        <T style={{ color: colors.warning, fontSize: 13 }}>En orange : valeur inhabituelle, à vérifier à la prochaine mesure.</T>
                      ) : null}
                    </>
                  ) : (
                    <EmptyLine>Pas encore mesuré au kit.</EmptyLine>
                  )}
                  {canAddUnit ? (
                    <SheetButton label="Mesurer le sol" onPress={() => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", agroid: agroid ?? "", nom: name ?? "" } })} />
                  ) : null}
                </SheetCard>
              ) : null}

              {detail && id && workspace ? (
                <>
                  <SoilAssessmentCard parcelId={id} workspace={workspace} reload={reload} canEdit={canEdit} onExpired={expire} />
                  <Pressable
                    onPress={() => router.push({ pathname: "/parcelles/bilan-sol", params: { id, nom: name ?? "" } })}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.linkCard, pressed && { opacity: 0.85 }]}
                  >
                    <View style={styles.linkArt}>
                      <FieldArt kind="report" size={30} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T style={{ fontSize: 16, fontWeight: "600" }}>Bilan de sol complet</T>
                      <T style={{ fontSize: 13, color: colors.muted }}>Analyses, mesures et conseils de fertilisation</T>
                    </View>
                    <ChevronRight size={20} color={colors.muted} />
                  </Pressable>
                </>
              ) : null}

              {validation ? (
                <SheetCard>
                  <CardHead
                    art="shield"
                    title={VALIDATION_LABELS[validation.status] ?? validation.status}
                    hint={
                      detail?.current_geometry
                        ? `Contour version ${detail.current_geometry.version} · ${CAPTURE_LABELS[detail.current_geometry.capture_method] ?? detail.current_geometry.capture_method}`
                        : null
                    }
                  />
                  {validation.labels.map((label) => (
                    <View key={label} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                      <TriangleAlert size={16} color={colors.warning} style={{ marginTop: 3 }} />
                      <T style={{ flex: 1, fontSize: 15 }}>{label}</T>
                    </View>
                  ))}
                </SheetCard>
              ) : null}

              {detail ? (
                <SheetCard>
                  <CardHead art="units" title="Unités de culture" hint={units.length ? `${units.length} unité${units.length > 1 ? "s" : ""}` : null} />
                  {units.length ? (
                    <View>
                      {units.map((u, i) => (
                        <View key={u.id} style={[styles.listRow, i < units.length - 1 && styles.listLine]}>
                          <View style={styles.unitCode}>
                            <T mono style={{ fontWeight: "700", fontSize: 13, color: colors.forest }}>
                              {u.code}
                            </T>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <T style={{ fontSize: 15, fontWeight: "500" }} numberOfLines={1}>
                              {u.name || `Unité ${u.code}`}
                            </T>
                            {u.status === "retired" ? (
                              <T style={{ fontSize: 13, color: colors.muted }}>Retirée</T>
                            ) : u.check.labels.length ? (
                              <T style={{ fontSize: 13, color: colors.warning }}>{u.check.labels.join(" · ")}</T>
                            ) : u.geometry ? (
                              <T style={{ fontSize: 13, color: colors.success }}>Contour dans la parcelle</T>
                            ) : null}
                          </View>
                          <T style={{ color: colors.muted, fontSize: 14 }}>{formatArea(Number(u.area_m2 ?? 0) || null)}</T>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <EmptyLine>Pas d&apos;unité : la parcelle est cultivée d&apos;un seul tenant.</EmptyLine>
                  )}
                  {canAddUnit ? <SheetButton label="Ajouter une unité" onPress={() => router.push({ pathname: "/parcelles/unite", params: { id: id ?? "" } })} /> : null}
                </SheetCard>
              ) : null}

              {detail && id ? (
                <>
                  <ParcelVisits parcelId={id} canCreate={canEdit && perms.includes("visits.create")} reload={reload} />
                  <ParcelMedia parcelId={id} label={agroid ?? name} canAdd={canEdit && perms.includes("files.create")} reload={reload} />
                </>
              ) : null}

              <SheetCard>
                <CardHead art="farmer" title="Exploitant" />
                {operators.length ? (
                  operators.map((o) => (
                    <View key={o.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <View style={styles.avatar}>
                        <T style={{ color: colors.forest, fontWeight: "700", fontSize: 16 }}>{initialsOf(...splitName(o.producer_name))}</T>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T style={{ fontWeight: "600", fontSize: 16 }} numberOfLines={1}>
                          {o.producer_name}
                        </T>
                        <T style={{ fontSize: 14, color: colors.muted }}>{o.operator_role === "primary" ? "Exploitant principal" : "Co-exploitant"}</T>
                      </View>
                      {phone && o.operator_role === "primary" ? (
                        <Pressable onPress={call} accessibilityRole="button" accessibilityLabel={`Appeler ${o.producer_name}`} style={styles.callBtn}>
                          <Phone size={20} color={colors.forest} />
                        </Pressable>
                      ) : null}
                    </View>
                  ))
                ) : (
                  <EmptyLine>{cached?.operator_name ?? (detail ? "Non renseigné" : "—")}</EmptyLine>
                )}
                {owners.length ? (
                  <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 4 }}>
                    <T style={{ fontSize: 13, color: colors.muted }}>Propriété</T>
                    {owners.map((o) => (
                      <T key={o.id} style={{ fontWeight: "600", fontSize: 15 }}>
                        {o.owner_display}
                      </T>
                    ))}
                  </View>
                ) : null}
              </SheetCard>
            </>
          )}
        </View>
      </ScrollView>

      {canVisit ? (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
            {phone ? (
              <Pressable onPress={call} accessibilityRole="button" accessibilityLabel={`Appeler ${prio?.producer_name || "le producteur"}`} style={({ pressed }) => [styles.barSquare, pressed && { opacity: 0.85 }]}>
                <Phone size={22} color={colors.forest} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: id ?? "" } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.barPrimary, pressed && { opacity: 0.9 }]}
            >
              <ClipboardCheck size={20} color="#fff" />
              <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>Démarrer la visite</T>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Modal visible={qrOpen} transparent animationType="fade" onRequestClose={() => setQrOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setQrOpen(false)} accessibilityLabel="Fermer">
          <View style={styles.qrSheet} accessibilityViewIsModal>
            <Pressable onPress={() => setQrOpen(false)} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={10} style={[styles.roundButton, { alignSelf: "flex-end", backgroundColor: colors.surface }]}>
              <X size={20} color={colors.ink} />
            </Pressable>
            {agroid ? <QrCode value={agroidUrl(agroid)} size={230} label={`QR code de l'AgroID ${agroid}`} /> : null}
            <T style={{ fontSize: 20, fontWeight: "600", textAlign: "center" }}>{name || "Parcelle"}</T>
            <T mono style={{ fontSize: 16, color: colors.muted, textAlign: "center" }} selectable>
              {agroid}
            </T>
            <T style={{ fontSize: 14, color: colors.muted, textAlign: "center" }}>À scanner par un agent, un magasin d'intrants ou un acheteur.</T>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

type NextStep = { label: string; go: () => void };

function splitName(full: string): [string, string] {
  const parts = full.trim().split(/\s+/);
  return [parts[0] ?? "", parts.length > 1 ? (parts[parts.length - 1] ?? "") : ""];
}

function Stat({ label, value, dot }: { label: string; value: string; dot?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
        {label}
      </T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
        <T style={{ fontSize: 16, fontWeight: "600", flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </T>
      </View>
    </View>
  );
}

/** Avancement de la fiche AgroID : anneau, ce qui reste, et l'action suivante quand elle existe. */
function Completeness({ completeness, next }: { completeness: NonNullable<Detail["completeness"]>; next: NextStep | null }) {
  const size = 72;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const done = completeness.percent === 100;
  const left = completeness.blocks.filter((b) => !b.done);
  return (
    <SheetCard>
      <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
        <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: completeness.percent }}>
          <Svg width={size} height={size}>
            <Ring cx={size / 2} cy={size / 2} r={r} stroke={colors.brand50} strokeWidth={stroke} fill="none" />
            <Ring
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={done ? colors.leaf : colors.forest}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${(length * completeness.percent) / 100} ${length}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
            <T style={{ fontSize: 18, fontWeight: "600" }}>{completeness.percent}%</T>
          </View>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T style={styles.h3}>{done ? "Fiche AgroID complète" : "Compléter la fiche AgroID"}</T>
          {done ? (
            <T style={{ color: colors.muted, fontSize: 14 }}>Toutes les informations sont renseignées.</T>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {left.map((b) => (
                <View key={b.key} style={styles.missing}>
                  <T style={{ fontSize: 13, color: colors.ink }}>{b.label}</T>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
      {next ? <SheetButton label={next.label} tone="primary" onPress={next.go} /> : null}
    </SheetCard>
  );
}

const SOFT = { shadowColor: "#1B1D1C", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 } as const;

const styles = StyleSheet.create({
  floating: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  pillButton: { height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: colors.canvas, flexDirection: "row", alignItems: "center", gap: 8, ...shadow.card },
  heroBadge: { position: "absolute", left: 20, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  body: { paddingHorizontal: 20, marginTop: -44, gap: 20 },
  identity: { backgroundColor: colors.canvas, borderRadius: 28, padding: 20, gap: 14, ...SOFT },
  name: { fontSize: 27, fontWeight: "600", letterSpacing: -0.4, lineHeight: 33 },
  dashed: { borderBottomWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineStrong },
  stats: { flexDirection: "row", gap: 10 },
  agroid: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.forest, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  today: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, padding: 14 },
  todayIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  h2: { fontSize: 21, fontWeight: "500" },
  h3: { fontSize: 18, fontWeight: "600" },
  actions: { gap: 10, paddingBottom: 6, paddingRight: 4 },
  action: { width: 92, alignItems: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 20, backgroundColor: colors.canvas, ...shadow.card },
  offline: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: colors.warningBg, borderRadius: 18, padding: 14 },
  missing: { backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  listRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  listLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  cropBadge: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  unitCode: { minWidth: 44, height: 32, borderRadius: 10, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  measures: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  measure: { flexBasis: "45%", flexGrow: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.surface, gap: 2 },
  linkCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.canvas, borderRadius: 24, padding: 14, ...shadow.card },
  linkArt: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  callBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.canvas,
    paddingTop: 12,
    paddingHorizontal: 20,
    shadowColor: "#1B1D1C",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  barPrimary: { flex: 1, height: 56, borderRadius: 28, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  barSquare: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, backgroundColor: "rgba(17,24,20,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  qrSheet: { width: "100%", maxWidth: 380, backgroundColor: colors.canvas, borderRadius: 28, padding: 20, gap: 10, alignItems: "center" },
});
