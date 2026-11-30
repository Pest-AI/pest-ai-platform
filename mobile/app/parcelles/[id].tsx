import * as Linking from "expo-linking";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Circle, ClipboardCheck, CloudOff, Droplets, FlaskConical, Navigation, Ruler, ShieldCheck, Sprout, TriangleAlert, UserRound } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ParcelMedia, ParcelVisits } from "@/components/parcel-field";
import { ParcelSvgMap } from "@/components/parcel-svg-map";
import { QrCode } from "@/components/qr-code";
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

  const nextBlock = completeness?.blocks.find((b) => !b.done) ?? null;
  const remaining = completeness ? completeness.blocks.filter((b) => !b.done).length : 0;
  const nextAction: { label: string; go: () => void } | null =
    !nextBlock || !id
      ? null
      : (nextBlock.key === "water" || nextBlock.key === "soil") && canEdit
        ? { label: "Renseigner sol et eau", go: () => router.push({ pathname: "/parcelles/site", params: { id, agroid: agroid ?? "" } }) }
        : nextBlock.key === "cycle" && canStartCycle && parcelStatus !== "retired"
          ? { label: "Démarrer un cycle", go: () => router.push({ pathname: "/cycles/nouveau", params: { parcelle: id } }) }
          : null;
  const nextHint: Record<string, string> = {
    contour: "Relevez le contour au GPS en faisant le tour du champ.",
    operator: "Indiquez qui cultive la parcelle.",
    tenure: "Qui possède la parcelle, et à quelles conditions elle est exploitée. À compléter par la coopérative.",
    water: "Accès à l'eau, irrigation et aménagements.",
    soil: "Type de sol et texture, observés sur place.",
    cycle: "La culture en place cette campagne.",
    photo: "Une photo de la parcelle, ajoutée plus bas dans la fiche.",
  };
  const canVisit = canEdit && perms.includes("visits.create");
  const capture = detail?.current_geometry ? CAPTURE_LABELS[detail.current_geometry.capture_method] ?? null : null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={[formColumn, { paddingBottom: insets.bottom + 32 }]}>
      <View>
        {geometry ? (
          <ParcelSvgMap
            parcels={[{ ...(cached as CachedParcel), id: id ?? "", status: parcelStatus, geometry }]}
            selectedId={id}
            height={260 + insets.top}
            radius={0}
            padding={72}
            interactive={false}
          />
        ) : (
          <View style={{ height: 150 + insets.top, backgroundColor: colors.mapGround }} />
        )}
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={6}
          style={[styles.back, { top: insets.top + 10 }]}
        >
          <ArrowLeft size={20} color={colors.ink} strokeWidth={2.2} />
        </Pressable>
        {capture ? (
          <View style={[styles.captureChip, { top: insets.top + 16 }]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: validation?.flags.length ? colors.gold : "#7BD389" }} />
            <T style={{ color: "#fff", fontSize: 12, fontWeight: "500" }}>{capture}</T>
          </View>
        ) : null}
      </View>

      {loading && !cached ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 32 }} />
      ) : error && !cached ? (
        <View style={{ padding: 16 }}>
          <Alert>{error}</Alert>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16, gap: 12, marginTop: -64 }}>
          <View style={styles.pass} accessibilityLabel={`AgroID ${agroid ?? "en attente"}, ${name || "parcelle sans nom"}`}>
            <View style={{ flexDirection: "row", gap: 14, paddingHorizontal: 18, paddingTop: 16 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <T mono style={{ color: colors.gold, fontSize: 13, letterSpacing: 0.8 }} selectable>
                  {agroid ?? "AgroID en attente"}
                </T>
                <T style={{ color: "#fff", fontSize: 24, lineHeight: 29, fontWeight: "600", letterSpacing: -0.6 }}>{name || "Parcelle sans nom"}</T>
                {operators[0] || cached?.operator_name ? (
                  <T style={{ color: colors.onDarkMuted, fontSize: 13.5 }}>Exploitée par {operators[0]?.producer_name ?? cached?.operator_name}</T>
                ) : null}
              </View>
              {agroid ? (
                <View style={styles.qr}>
                  <QrCode value={agroidUrl(agroid)} size={64} label={`QR code de l'AgroID ${agroid}`} />
                </View>
              ) : null}
            </View>
            <View style={styles.passFacts}>
              <Fact label="Surface" value={formatArea(area)} />
              <Fact
                label="Statut"
                value={parcelStatus ? PARCEL_STATUS_LABELS[parcelStatus] ?? parcelStatus : "—"}
                dot={parcelStatus ? STATUS_COLORS[parcelStatus] : undefined}
                line
              />
              {completeness ? <Fact label="Fiche" value={`${completeness.percent} %`} line /> : null}
            </View>
          </View>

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

          {completeness ? (
            <View style={styles.card}>
              {nextBlock ? (
                <>
                  <T style={{ fontSize: 12.5, color: colors.muted }}>
                    Prochaine étape · {remaining} restante{remaining > 1 ? "s" : ""}
                  </T>
                  <T style={[styles.h2, { fontSize: 18, marginTop: 2 }]}>{nextBlock.label}</T>
                  <T style={{ fontSize: 14, lineHeight: 20, color: "#3F4B44", marginTop: 4 }}>{nextHint[nextBlock.key] ?? ""}</T>
                </>
              ) : (
                <>
                  <T style={{ fontSize: 12.5, color: colors.muted }}>Fiche complète</T>
                  <T style={[styles.h2, { fontSize: 18, marginTop: 2 }]}>Tout est renseigné</T>
                </>
              )}
              <View
                style={styles.segments}
                accessibilityRole="progressbar"
                accessibilityLabel={`Fiche remplie à ${completeness.percent} %`}
                accessibilityValue={{ min: 0, max: 100, now: completeness.percent }}
              >
                {completeness.blocks.map((b) => (
                  <View
                    key={b.key}
                    style={[styles.segment, { backgroundColor: b.done ? colors.forest : b.key === nextBlock?.key ? colors.gold : colors.line }]}
                  />
                ))}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 4, marginTop: 8 }}>
                {completeness.blocks.map((b) => (
                  <View key={b.key} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    {b.done ? <CheckCircle2 size={13} color={colors.forest} /> : <Circle size={13} color={colors.lineStrong} />}
                    <T style={{ fontSize: 12.5, color: b.done ? colors.ink : colors.muted, fontWeight: b.key === nextBlock?.key ? "600" : "400" }}>{b.label}</T>
                  </View>
                ))}
              </View>
              {nextAction ? (
                <Pressable onPress={nextAction.go} accessibilityRole="button" style={({ pressed }) => [styles.cta, { marginTop: 14 }, pressed && { opacity: 0.9 }]}>
                  <T style={{ color: "#fff", fontWeight: "600" }}>{nextAction.label}</T>
                  <ArrowRight size={18} color="#fff" strokeWidth={2.2} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.tiles}>
            {centroid ? <Tile Icon={Navigation} label="Itinéraire" onPress={directions} /> : null}
            {canVisit && id ? <Tile Icon={ClipboardCheck} label="Visite" onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: id } })} /> : null}
            {canStartCycle && parcelStatus !== "retired" && id ? (
              <Tile Icon={Sprout} label="Cycle" onPress={() => router.push({ pathname: "/cycles/nouveau", params: { parcelle: id } })} />
            ) : null}
          </View>
          {centroid ? (
            <T mono style={{ color: colors.muted, fontSize: 12, textAlign: "center" }} selectable>
              {centroid[1].toFixed(5)}° N · {Math.abs(centroid[0]).toFixed(5)}° {centroid[0] < 0 ? "O" : "E"}
            </T>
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
                      <T mono style={{ fontWeight: "600" }}>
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
                  <T style={{ color: colors.forest, fontWeight: "600" }}>Ajouter une unité</T>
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
                        <T style={{ fontWeight: "600" }}>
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
                  <T style={{ color: "#fff", fontWeight: "600" }}>Démarrer un cycle</T>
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
                    <T style={{ fontWeight: "600", fontSize: 14, flexShrink: 1, textAlign: "right" }}>{value}</T>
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
                  <T style={{ color: colors.forest, fontWeight: "600" }}>{site ? "Mettre à jour" : "Compléter sol et eau"}</T>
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
                  <T style={{ color: colors.forest, fontWeight: "600" }}>Mesurer le sol</T>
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
                  <T style={{ fontWeight: "600" }}>{o.producer_name}</T>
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
                  <T key={o.id} style={{ fontWeight: "600", marginTop: 4 }}>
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
  back: {
    position: "absolute",
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  captureChip: {
    position: "absolute",
    right: 16,
    height: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(13,42,27,0.72)",
  },
  card: { backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 16, ...shadow.card },
  h2: { fontSize: 16, fontWeight: "600", letterSpacing: -0.2 },
  pass: { backgroundColor: colors.deep, borderRadius: 22, overflow: "hidden", ...shadow.float, shadowOpacity: 0.3 },
  qr: { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 14, padding: 6 },
  passFacts: { flexDirection: "row", marginTop: 14, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.16)", borderStyle: "dashed" },
  offline: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: 12,
  },
  segments: { flexDirection: "row", gap: 4, marginTop: 12 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  tiles: { flexDirection: "row", gap: 8 },
  tile: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  cta: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.forest,
    borderRadius: radius.md,
    minHeight: 48,
    paddingVertical: 12,
  },
});

function Tile({ Icon, label, onPress }: { Icon: typeof Navigation; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.subtle }]}>
      <Icon size={20} color={colors.forest} strokeWidth={2} />
      <T style={{ fontSize: 12.5, fontWeight: "500" }}>{label}</T>
    </Pressable>
  );
}

function Fact({ label, value, dot, line }: { label: string; value: string; dot?: string; line?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 1, paddingVertical: 10, paddingHorizontal: 18, borderLeftWidth: line ? 1 : 0, borderLeftColor: "rgba(255,255,255,0.12)" }}>
      <T style={{ color: colors.onDarkMuted, fontSize: 11.5 }}>{label}</T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {dot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} /> : null}
        <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
          {value}
        </T>
      </View>
    </View>
  );
}
