import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Camera, ChevronRight, ClipboardCheck, Phone, Scale, CloudOff, Droplets, Fingerprint, FlaskConical, Gauge, ListChecks, Navigation, Ruler, ShieldCheck, Sprout, TriangleAlert, UserRound } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle as Ring } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelMedia, ParcelVisits } from "@/components/parcel-field";
import { ParcelMap } from "@/components/parcel-map";
import { QrCode } from "@/components/qr-code";
import { Alert, StatusPill, T } from "@/components/ui";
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
import { colors, radius, shadow } from "@/theme";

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
    open && has("visits.create") ? { label: "Visite", Icon: ClipboardCheck, go: () => router.push({ pathname: "/visites/nouvelle", params: { parcelle: id ?? "" } }) } : null,
    open && has("diagnostics.request", "personal.diagnostics.request")
      ? { label: "Diagnostic", Icon: Camera, go: () => router.push({ pathname: "/diagnostic/nouveau", params: { parcelle: id ?? "" } }) }
      : null,
    canEdit && open ? { label: "Sol", Icon: Gauge, go: () => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", agroid: agroid ?? "", nom: name ?? "" } }) } : null,
    canStartCycle && open && (cycles ?? []).some((c) => canWeigh(c.status) && !c.is_archived)
      ? { label: "Pesée", Icon: Scale, go: () => router.push({ pathname: "/pesee", params: { parcelle: id ?? "" } }) }
      : null,
    canStartCycle ? { label: "Itinéraire", Icon: ListChecks, go: () => router.push({ pathname: "/itineraire", params: { parcelle: id ?? "" } }) } : null,
  ].filter(Boolean) as { label: string; Icon: typeof Camera; go: () => void }[];

  const directions = () => {
    if (!centroid) return;
    const [lon, lat] = centroid;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`);
  };

  const canVisit = open && has("visits.create");
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={[formColumn, { paddingBottom: insets.bottom + (canVisit ? 120 : 32) }]}>
      <View>
        {geometry ? (
          <View style={{ height: 300 + insets.top }}>
            <ParcelMap
              parcels={[{ ...(cached as CachedParcel), id: id ?? "", status: parcelStatus, geometry, centroid }]}
              base="satellite"
              height={300 + insets.top}
              still
            />
          </View>
        ) : (
          <View style={{ height: 140 + insets.top, backgroundColor: colors.forest }} />
        )}
        <View style={[styles.floating, { top: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={8} style={styles.roundButton}>
            <ArrowLeft size={22} color={colors.ink} />
          </Pressable>
          {centroid ? (
            <Pressable onPress={directions} accessibilityRole="button" accessibilityLabel="Itinéraire vers la parcelle (Google Maps)" style={styles.pillButton}>
              <Navigation size={16} color={colors.forest} />
              <T style={{ color: colors.forest, fontWeight: "700" }}>Itinéraire</T>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.sheet}>
        {loading && !cached ? (
          <ActivityIndicator color={colors.forest} style={{ marginTop: 32 }} />
        ) : error && !cached ? (
          <Alert>{error}</Alert>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start", paddingHorizontal: 4, paddingBottom: 6 }}>
              <View style={{ flex: 1, gap: 8 }}>
                <View style={styles.agroid}>
                  <Fingerprint size={15} color={colors.gold} />
                  <T mono style={{ color: "#fff", fontSize: 15 }} selectable>
                    {agroid ?? "AgroID en attente"}
                  </T>
                </View>
                <T style={{ fontSize: 28, fontWeight: "700", letterSpacing: -0.4, lineHeight: 33 }}>{name || "Parcelle sans nom"}</T>
                <View style={{ flexDirection: "row", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  {parcelStatus ? (
                    <StatusPill tone={STATUS_TONES[parcelStatus] ?? "neutral"} label={PARCEL_STATUS_LABELS[parcelStatus] ?? parcelStatus} />
                  ) : null}
                  <T style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{formatArea(area)}</T>
                </View>
                {centroid ? (
                  <T mono style={{ color: colors.muted, fontSize: 12 }} selectable>
                    {centroid[1].toFixed(5)}° N, {Math.abs(centroid[0]).toFixed(5)}° W
                  </T>
                ) : null}
              </View>
              {agroid ? (
                <View style={styles.qr}>
                  <QrCode value={agroidUrl(agroid)} size={76} label={`QR code de l'AgroID ${agroid}`} />
                </View>
              ) : null}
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
                    {prio.level === "critical" ? `Urgent : ${kindOf(prio).label.toLowerCase()}` : `À suivre : ${kindOf(prio).label.toLowerCase()}`}
                  </T>
                  <T style={{ fontSize: 14, color: colors.ink }}>{prio.reason}</T>
                </View>
              </View>
            ) : null}

            {actions.length ? (
              <View style={styles.actions} accessibilityRole="menu">
                {actions.map((a, i) => (
                  <Pressable
                    key={a.label}
                    onPress={a.go}
                    accessibilityRole="button"
                    accessibilityLabel={a.label}
                    style={({ pressed }) => [styles.action, i === 0 && { backgroundColor: colors.forest }, pressed && { transform: [{ scale: 0.97 }] }]}
                  >
                    <a.Icon size={26} color={i === 0 ? "#fff" : colors.forest} strokeWidth={1.9} />
                    <T style={{ fontSize: 13, fontWeight: "600", color: i === 0 ? "#fff" : colors.night }} numberOfLines={1}>
                      {a.label}
                    </T>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {completeness ? <Completeness completeness={completeness} next={nextStep} /> : null}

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

            {weather ? <WeatherCard weather={weather.data} offline={weather.offline} /> : null}

            {offline ? (
              <View style={styles.offline}>
                <CloudOff size={16} color={colors.warning} />
                <T style={{ flex: 1, fontSize: 13, color: colors.warning }}>
                  {detail
                    ? "Hors ligne : fiche de la dernière consultation. Vos saisies partiront au retour du réseau."
                    : `Hors ligne : copie ${syncedAt ? `mise à jour ${freshness(syncedAt)}` : "locale"}. Ouvrez une fois la fiche avec du réseau pour pouvoir y saisir hors ligne.`}
                </T>
              </View>
            ) : null}

          {validation ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {validation.flags.length ? (
                  <TriangleAlert size={18} color={colors.gold} />
                ) : (
                  <ShieldCheck size={18} color={colors.leaf} />
                )}
                <T style={styles.h2}>{VALIDATION_LABELS[validation.status] ?? validation.status}</T>
              </View>
              {validation.labels.map((label) => (
                <T key={label} style={{ marginTop: 6 }}>
                  • {label}
                </T>
              ))}
              {detail?.current_geometry ? (
                <T style={{ fontSize: 13, color: colors.muted, marginTop: 6 }}>
                  Version {detail.current_geometry.version} ·{" "}
                  {CAPTURE_LABELS[detail.current_geometry.capture_method] ?? detail.current_geometry.capture_method}
                </T>
              ) : null}
            </View>
          ) : null}

          {detail ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ruler size={18} color={colors.forest} />
                <T style={styles.h2}>Unités de culture</T>
              </View>
              {units.length ? (
                units.map((u) => (
                  <View key={u.id} style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T mono style={{ fontWeight: "700" }}>
                        {u.code}
                      </T>
                      <T style={{ flex: 1 }}>{u.name || ""}</T>
                      <T mono style={{ color: colors.muted, fontSize: 13 }}>
                        {formatArea(Number(u.area_m2 ?? 0) || null)}
                      </T>
                    </View>
                    {u.status === "retired" ? (
                      <T style={{ fontSize: 13, color: colors.muted }}>Retirée</T>
                    ) : u.check.labels.length ? (
                      <T style={{ fontSize: 13, color: colors.warning }}>{u.check.labels.join(" · ")}</T>
                    ) : u.geometry ? (
                      <T style={{ fontSize: 13, color: colors.success }}>Contour dans la parcelle</T>
                    ) : null}
                  </View>
                ))
              ) : (
                <T style={{ color: colors.muted, marginTop: 6 }}>Pas d&apos;unité : la parcelle est cultivée d&apos;un seul tenant.</T>
              )}
              {canAddUnit ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/parcelles/unite", params: { id: id ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.forest }]}
                >
                  <T style={{ color: colors.forest, fontWeight: "700" }}>Ajouter une unité</T>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {detail && cycles ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Sprout size={18} color={colors.forest} />
                <T style={styles.h2}>Cycles de culture</T>
              </View>
              {cycles.length ? (
                cycles.slice(0, 8).map((c) => {
                  const st = CYCLE_STATUS[c.status] ?? { label: c.status, tone: "neutral" as const };
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => router.push({ pathname: "/cycles/[id]", params: { id: c.id } })}
                      accessibilityRole="button"
                      style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}
                    >
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: "700" }}>
                          {c.crop.name_fr}
                          {c.cultivation_unit ? ` · ${c.cultivation_unit.code}` : ""}
                        </T>
                        <T style={{ fontSize: 13, color: colors.muted }}>
                          {c.campaign?.name ?? "Hors campagne"} · {st.label}
                        </T>
                      </View>
                      <ChevronRight size={18} color={colors.muted} />
                    </Pressable>
                  );
                })
              ) : (
                <T style={{ color: colors.muted, marginTop: 6 }}>Aucun cycle de culture.</T>
              )}
              {canStartCycle && cycles.some((c) => c.status === "planned" || c.status === "in_progress") ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/itineraire", params: { parcelle: id ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.brand100 }]}
                >
                  <T style={{ color: colors.forest, fontWeight: "700" }}>Itinéraire : cocher les étapes</T>
                </Pressable>
              ) : null}
              {canStartCycle && parcelStatus !== "retired" ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/cycles/nouveau", params: { parcelle: id ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12 }]}
                >
                  <T style={{ color: "#fff", fontWeight: "700" }}>Démarrer un cycle</T>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {detail ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Droplets size={18} color={colors.forest} />
                <T style={styles.h2}>Sol et eau</T>
              </View>
              {siteLines.length ? (
                siteLines.map(([label, value]) => (
                  <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 8 }}>
                    <T style={{ color: colors.muted, fontSize: 14 }}>{label}</T>
                    <T style={{ fontWeight: "700", fontSize: 14, flexShrink: 1, textAlign: "right" }}>{value}</T>
                  </View>
                ))
              ) : (
                <T style={{ color: colors.muted, marginTop: 6 }}>Pas encore renseigné.</T>
              )}
              {site?.scheme_name ? <T style={{ marginTop: 8, fontSize: 14 }}>{site.scheme_name}</T> : null}
              {canEdit ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/parcelles/site", params: { id: id ?? "", agroid: agroid ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.forest }]}
                >
                  <T style={{ color: colors.forest, fontWeight: "700" }}>{site ? "Mettre à jour" : "Compléter sol et eau"}</T>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {detail ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <FlaskConical size={18} color={colors.forest} />
                <T style={[styles.h2, { flex: 1 }]}>Mesures du sol</T>
                {detail.soil_test_count > 1 ? (
                  <T style={{ color: colors.muted, fontSize: 13 }}>{detail.soil_test_count} mesures</T>
                ) : null}
              </View>
              {detail.latest_soil_test ? (
                <>
                  <T style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>
                    {new Date(detail.latest_soil_test.measured_at).toLocaleDateString("fr-FR")}
                    {detail.latest_soil_test.depth_cm ? ` · sonde à ${detail.latest_soil_test.depth_cm} cm` : ""}
                    {detail.latest_soil_test.device_model ? ` · ${detail.latest_soil_test.device_model}` : ""}
                  </T>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                    {detail.latest_soil_test.values.map((v) => (
                      <View key={v.parameter} style={[styles.measure, v.unusual && { backgroundColor: colors.warningBg }]}>
                        <T style={{ fontSize: 12, color: v.unusual ? colors.warning : colors.muted }}>{v.label}</T>
                        <T mono style={{ fontSize: 16 }}>
                          {formatSoilValue(v.value, v.unit)}
                        </T>
                      </View>
                    ))}
                  </View>
                  {detail.latest_soil_test.values.some((v) => v.unusual) ? (
                    <T style={{ color: colors.warning, fontSize: 13, marginTop: 8 }}>En orange : valeur inhabituelle, à vérifier à la prochaine mesure.</T>
                  ) : null}
                </>
              ) : (
                <T style={{ color: colors.muted, marginTop: 6 }}>Pas encore mesuré au kit.</T>
              )}
              {canAddUnit ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", agroid: agroid ?? "", nom: name ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.forest }]}
                >
                  <T style={{ color: colors.forest, fontWeight: "700" }}>Mesurer le sol</T>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {detail && id && workspace ? (
            <>
              <SoilAssessmentCard parcelId={id} workspace={workspace} reload={reload} canEdit={canEdit} onExpired={expire} />
              <Pressable
                onPress={() => router.push({ pathname: "/parcelles/bilan-sol", params: { id, nom: name ?? "" } })}
                accessibilityRole="button"
                style={[styles.cta, { backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.forest }]}
              >
                <T style={{ color: colors.forest, fontWeight: "700" }}>Bilan de sol complet</T>
              </Pressable>
            </>
          ) : null}

          {detail && id ? (
            <>
              <ParcelVisits parcelId={id} canCreate={canEdit && perms.includes("visits.create")} reload={reload} />
              <ParcelMedia parcelId={id} label={agroid ?? name} canAdd={canEdit && perms.includes("files.create")} reload={reload} />
            </>
          ) : null}

          <View style={styles.card}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <UserRound size={18} color={colors.forest} />
              <T style={styles.h2}>Exploitant</T>
            </View>
            {operators.length ? (
              operators.map((o) => (
                <View key={o.id} style={{ marginTop: 8 }}>
                  <T style={{ fontWeight: "700" }}>{o.producer_name}</T>
                  <T style={{ fontSize: 13, color: colors.muted }}>
                    {o.operator_role === "primary" ? "Exploitant principal" : "Co-exploitant"}
                  </T>
                </View>
              ))
            ) : (
              <T style={{ color: colors.muted, marginTop: 6 }}>{cached?.operator_name ?? (detail ? "Non renseigné" : "—")}</T>
            )}
            {owners.length ? (
              <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
                <T style={{ fontSize: 13, color: colors.muted }}>Propriété</T>
                {owners.map((o) => (
                  <T key={o.id} style={{ fontWeight: "700", marginTop: 4 }}>
                    {o.owner_display}
                  </T>
                ))}
              </View>
            ) : null}
          </View>
          </View>
        )}
      </View>
    </ScrollView>
    {canVisit ? (
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
          {prio?.producer_phone ? (
            <Pressable
              onPress={() => void Linking.openURL(`tel:${prio.producer_phone.replace(/\s/g, "")}`)}
              accessibilityRole="button"
              accessibilityLabel={`Appeler ${prio.producer_name || "le producteur"}`}
              style={({ pressed }) => [styles.barSquare, pressed && { opacity: 0.85 }]}
            >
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
    </View>
  );
}

type NextStep = { label: string; go: () => void };

/** Avancement de la fiche AgroID : anneau, ce qui reste, et l'action suivante quand elle existe. */
function Completeness({ completeness, next }: { completeness: NonNullable<Detail["completeness"]>; next: NextStep | null }) {
  const size = 68;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const done = completeness.percent === 100;
  const left = completeness.blocks.filter((b) => !b.done);
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: completeness.percent }}>
          <Svg width={size} height={size}>
            <Ring cx={size / 2} cy={size / 2} r={r} stroke={colors.subtle} strokeWidth={stroke} fill="none" />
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
            <T style={{ fontSize: 17, fontWeight: "700" }}>{completeness.percent}%</T>
          </View>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={styles.h2}>{done ? "Fiche AgroID complète" : "Fiche AgroID"}</T>
          <T style={{ color: colors.muted, fontSize: 14, lineHeight: 19 }}>
            {done ? "Toutes les informations sont renseignées." : `Reste : ${left.map((b) => b.label.toLowerCase()).join(", ")}.`}
          </T>
        </View>
      </View>
      {next ? (
        <Pressable onPress={next.go} accessibilityRole="button" style={({ pressed }) => [styles.cta, { marginTop: 14 }, pressed && { opacity: 0.85 }]}>
          <T style={{ color: "#fff", fontWeight: "700" }}>{next.label}</T>
          <ChevronRight size={18} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: colors.surface, padding: 20, paddingTop: 22 },
  floating: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  today: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, padding: 14 },
  todayIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, paddingHorizontal: 20 },
  barPrimary: { flex: 1, height: 56, borderRadius: 18, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  barSquare: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  pillButton: { height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: colors.canvas, flexDirection: "row", alignItems: "center", gap: 8, ...shadow.card },
  qr: { backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 8, ...shadow.card },
  measure: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.subtle, minWidth: "30%" },
  card: { backgroundColor: colors.canvas, borderRadius: radius.xl, padding: 16, ...shadow.card },
  actions: { flexDirection: "row", gap: 8 },
  action: {
    flex: 1,
    height: 84,
    borderRadius: radius.lg,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...shadow.card,
  },
  h2: { fontSize: 17, fontWeight: "700" },
  agroid: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.night,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  offline: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: 12,
  },
  cta: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.forest,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
});
