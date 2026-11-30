import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, CloudOff, Droplets, Fingerprint, Navigation, Ruler, ShieldCheck, Sprout, TriangleAlert, UserRound, FlaskConical } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelMedia, ParcelVisits } from "@/components/parcel-field";
import { ParcelSvgMap } from "@/components/parcel-svg-map";
import { QrCode } from "@/components/qr-code";
import { FieldPattern } from "@/components/space-header";
import { Alert, StatusPill, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { cachedGet } from "@/lib/offline-cache";
import { CYCLE_STATUS } from "@/lib/agriculture";
import { formatArea } from "@/lib/geo";
import { agroidUrl } from "@/lib/qr";
import { CAPTURE_LABELS, PARCEL_STATUS_LABELS, STATUS_COLORS, STATUS_TONES, VALIDATION_LABELS } from "@/lib/parcel-labels";
import { type CachedParcel, freshness, loadSnapshot } from "@/lib/parcel-cache";
import { useSession } from "@/lib/session";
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
        const [context, list] = await Promise.all([
          cachedGet<{ permissions: string[] }>(api, "/api/v1/workspace/", { workspace }).catch(() => null),
          cachedGet<{ results: CycleRow[] }>(api, "/api/v1/crop-cycles/", { workspace, query: { parcel: id } }).catch(() => null),
        ]);
        if (!cancelled) {
          setPerms(context?.data.permissions ?? []);
          setCycles(list ? list.data.results : null);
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

  const directions = () => {
    if (!centroid) return;
    const [lon, lat] = centroid;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={[formColumn, { paddingBottom: insets.bottom + 32 }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={10} style={styles.back}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T style={{ color: colors.ink, fontSize: 17, fontWeight: "700" }}>Fiche parcelle</T>
      </View>

      {loading && !cached ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 32 }} />
      ) : error && !cached ? (
        <View style={{ padding: 16 }}>
          <Alert>{error}</Alert>
        </View>
      ) : (
        <View style={{ padding: 16, gap: 14 }}>
          <View style={styles.idCard}>
            <FieldPattern />
            <View style={{ flexDirection: "row", gap: 14 }}>
              <View style={{ flex: 1, gap: 10 }}>
                <View style={styles.agroid}>
                  <Fingerprint size={15} color={colors.deep} />
                  <T style={{ color: colors.deep, fontSize: 12, fontWeight: "800", letterSpacing: 0.4 }}>AgroID</T>
                </View>
                <T mono style={{ color: "#fff", fontSize: 19, letterSpacing: 0.5 }} selectable>
                  {agroid ?? "En attente"}
                </T>
                <T style={{ color: "#fff", fontSize: 25, fontWeight: "800", letterSpacing: -0.4 }}>{name || "Parcelle sans nom"}</T>
              </View>
              {agroid ? (
                <View style={styles.qr}>
                  <QrCode value={agroidUrl(agroid)} size={78} label={`QR code de l'AgroID ${agroid}`} />
                </View>
              ) : null}
            </View>
            <View style={styles.idFacts}>
              <Fact label="Surface" value={formatArea(area)} />
              <View style={styles.factSep} />
              <Fact
                label="Statut"
                value={parcelStatus ? PARCEL_STATUS_LABELS[parcelStatus] ?? parcelStatus : "—"}
                dot={parcelStatus ? STATUS_COLORS[parcelStatus] : undefined}
              />
              {completeness ? (
                <>
                  <View style={styles.factSep} />
                  <Fact label="Fiche" value={`${completeness.percent} %`} />
                </>
              ) : null}
            </View>
          </View>

          {completeness ? (
            <View style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                <T style={styles.h2}>Complétude de la fiche</T>
                <T mono style={{ fontSize: 20, color: completeness.percent === 100 ? colors.success : colors.goldDeep }}>
                  {completeness.percent} %
                </T>
              </View>
              <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: completeness.percent }}>
                <View style={[styles.barFill, { width: `${completeness.percent}%` }]} />
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 8, marginTop: 14 }}>
                {completeness.blocks.map((b) => (
                  <View key={b.key} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    {b.done ? <CheckCircle2 size={15} color={colors.success} /> : <Circle size={15} color={colors.lineStrong} />}
                    <T style={{ fontSize: 13.5, fontWeight: b.done ? "700" : "600", color: b.done ? colors.ink : colors.muted }}>{b.label}</T>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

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

          {geometry ? (
            <ParcelSvgMap parcels={[{ ...(cached as CachedParcel), id: id ?? "", status: parcelStatus, geometry }]} height={240} />
          ) : null}

          {centroid ? (
            <View style={[styles.card, { gap: 10 }]}>
              <T style={styles.h2}>Se rendre sur la parcelle</T>
              <T mono style={{ color: colors.muted }} selectable>
                {centroid[1].toFixed(5)}° N, {Math.abs(centroid[0]).toFixed(5)}° W
              </T>
              <Pressable onPress={directions} accessibilityRole="button" style={styles.cta}>
                <Navigation size={18} color="#fff" />
                <T style={{ color: "#fff", fontWeight: "700" }}>Itinéraire (Google Maps)</T>
              </Pressable>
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
                  onPress={() => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", agroid: agroid ?? "" } })}
                  accessibilityRole="button"
                  style={[styles.cta, { marginTop: 12, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.forest }]}
                >
                  <T style={{ color: colors.forest, fontWeight: "700" }}>Mesurer le sol</T>
                </Pressable>
              ) : null}
            </View>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  measure: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.subtle, minWidth: "30%" },
  top: { backgroundColor: "transparent", paddingHorizontal: 12, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 8 },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: colors.canvas, borderRadius: 22, padding: 18, ...shadow.card },
  h2: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  idCard: { backgroundColor: colors.deep, borderRadius: 26, padding: 20, gap: 18, overflow: "hidden", ...shadow.float },
  agroid: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: 999,
    paddingHorizontal: 10,
    height: 26,
  },
  qr: { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 16, padding: 8 },
  idFacts: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18, paddingVertical: 12, paddingHorizontal: 6 },
  factSep: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.14)" },
  offline: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: 12,
  },
  bar: { height: 10, borderRadius: 5, backgroundColor: colors.subtle, marginTop: 12, overflow: "hidden" },
  barFill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
  cta: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.forest,
    borderRadius: 16,
    paddingVertical: 14,
  },
});

function Fact({ label, value, dot }: { label: string; value: string; dot?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 3 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
        <T style={{ color: "#fff", fontSize: 15, fontWeight: "700" }} numberOfLines={1}>
          {value}
        </T>
      </View>
      <T style={{ color: colors.onDarkMuted, fontSize: 12, fontWeight: "600" }}>{label}</T>
    </View>
  );
}
