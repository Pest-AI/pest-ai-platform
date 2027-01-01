import * as Linking from "expo-linking";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CalendarDays, ChevronRight, Fingerprint, Languages, MapPin, MessageCircle, MessageSquareText, Phone, Plus, User, Users } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Initials, Pill } from "@/components/agent-ui";
import { FieldArt } from "@/components/home-art";
import { ParcelMap } from "@/components/parcel-map";
import { ParcelView } from "@/components/parcel-view";
import { CardHead, EmptyLine, SheetCard } from "@/components/sheet-ui";
import { photoFor } from "@/lib/crop-photos";
import { type CachedParcel, loadSnapshot } from "@/lib/parcel-cache";
import { classOf, cropPalette, formatIndex, useVegetation } from "@/lib/vegetation";
import { ProducerAccount } from "@/components/producer-account";
import { ProducerPhoto } from "@/components/producer-photo";
import { SmsConsentCard } from "@/components/sms-consent";
import { Alert, Button, T, initialsOf } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { LANGUAGE_LABELS, RELATIONSHIP_LABELS, SEX_LABELS } from "@/lib/labels";
import { hectares } from "@/lib/format";
import { formColumn } from "@/lib/layout";
import { formatPhone } from "@/lib/phone";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import type { Paginated, Producer, WorkspaceContext } from "@/lib/types";
import { colors, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

type ParcelRow = components["schemas"]["ParcelList"];

function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Fiche producteur (lot 19, maquette « Fiche producteur ») : identité, ses parcelles, accords, contacts. */
export default function ProducerScreen() {
  const { id, nouveau } = useLocalSearchParams<{ id: string; nouveau?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [producer, setProducer] = useState<Producer | null>(null);
  const [parcels, setParcels] = useState<ParcelRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canEnrolParcel, setCanEnrolParcel] = useState(false);
  const [canAddPhoto, setCanAddPhoto] = useState(false);
  const [canOpenAccount, setCanOpenAccount] = useState(false);
  // Contours gardés sur le téléphone : la carte de ses parcelles s'affiche sans appel de plus.
  const [shapes, setShapes] = useState<Record<string, CachedParcel>>({});
  useEffect(() => {
    if (!workspace) return;
    void loadSnapshot(workspace).then((snap) => setShapes(Object.fromEntries((snap?.parcels ?? []).map((c) => [c.id, c]))));
  }, [workspace]);
  const vegetation = useVegetation(workspace);

  const load = useCallback(async () => {
    if (!workspace || !id) return;
    setError(null);
    try {
      const [data, context] = await Promise.all([
        api.request<Producer>(`/api/v1/producers/${id}/`, { workspace }),
        api.request<WorkspaceContext>("/api/v1/workspace/", { workspace }),
      ]);
      setProducer(data);
      setCanEnrolParcel(context.permissions.includes("parcels.create"));
      setCanAddPhoto(context.permissions.includes("files.create"));
      setCanOpenAccount(context.permissions.includes("producers.create"));
      if (context.permissions.includes("parcels.view")) {
        // Ses parcelles : celles dont il est l'exploitant en cours.
        api
          .request<Paginated<ParcelRow>>("/api/v1/parcels/", { workspace, query: { producer: id } })
          .then((r) => setParcels(r.results))
          .catch(() => setParcels(null));
      }
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (e instanceof ApiError && e.status === 404) setError("Ce producteur n'est pas (ou plus) rattaché à votre organisation.");
      else setError(e instanceof NetworkError || e instanceof ApiError ? e.message : "Une erreur est survenue.");
    }
  }, [workspace, id, expire]);

  useEffect(() => {
    void load();
  }, [load]);

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const p = producer;
  const age = p?.birth_year ? new Date().getFullYear() - p.birth_year : null;
  const whatsapp = p?.contacts.find((c) => c.contact_type === "whatsapp");
  const area = (parcels ?? []).reduce((n, r) => n + Number(r.current_area_m2 ?? 0), 0);
  const since = p?.assignment?.start_date ? p.assignment.start_date.slice(0, 4) : "—";
  const facts: [typeof User, string, string][] = p
    ? [
        [User, "Sexe", p.sex ? (SEX_LABELS[p.sex] ?? p.sex) : "Non renseigné"],
        [CalendarDays, "Année de naissance", p.birth_year ? `${p.birth_year} (≈ ${age} ans)` : "Non renseignée"],
        [MapPin, "Village ou commune", p.locality_text || "Non renseigné"],
        [Languages, "Langue préférée", LANGUAGE_LABELS[p.preferred_language ?? "fr"] ?? "Français"],
        [
          Users,
          "Ménage",
          p.household_size
            ? `${p.household_size} pers.${p.household_farm_workers != null ? `, dont ${p.household_farm_workers} aux champs` : ""}`
            : "Non renseigné",
        ],
      ]
    : [];

  // Ses parcelles, avec leur contour (copie du téléphone) quand il est connu.
  const mapped: CachedParcel[] = (parcels ?? []).map((r) => ({
    id: r.id,
    agroid: r.agroid,
    local_name: r.local_name,
    status: r.status,
    area_m2: r.current_area_m2,
    validation_status: shapes[r.id]?.validation_status ?? null,
    centroid: (r.centroid as [number, number] | null) ?? shapes[r.id]?.centroid ?? null,
    operator_name: null,
    geometry: shapes[r.id]?.geometry ?? null,
  }));
  const onMap = mapped.filter((m) => m.geometry || m.centroid);
  const palette = cropPalette((parcels ?? []).map((r) => vegetation.byParcel[r.id]?.crop).filter(Boolean) as string[]);
  const enrol = () => p && router.push({ pathname: "/parcelles/nouvelle", params: { producteur: p.id } });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
        <StatusLight />
        <View style={[formColumn, { width: "100%", paddingHorizontal: 20, gap: 18 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour" hitSlop={8} style={styles.back}>
              <ArrowLeft size={22} color="#fff" />
            </Pressable>
            <T style={{ flex: 1, color: colors.onForestMuted, fontSize: 15 }}>Fiche producteur</T>
          </View>
          {p ? (
            <>
              <View style={styles.identity}>
                <View style={styles.avatarRing}>
                  <Initials text={initialsOf(p.first_name, p.last_name)} seed={p.id} size={72} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <T style={styles.name} numberOfLines={2} accessibilityRole="header">
                    {p.first_name} {p.last_name}
                  </T>
                  <T style={styles.sub} numberOfLines={1}>
                    {[p.locality_text, LANGUAGE_LABELS[p.preferred_language ?? "fr"]].filter(Boolean).join(" · ")}
                  </T>
                  <View style={styles.code}>
                    <T mono style={{ color: "#fff", fontSize: 13 }} accessibilityLabel={`Identifiant producteur ${p.producer_code}`} selectable>
                      {p.producer_code}
                    </T>
                  </View>
                </View>
              </View>
              <View style={styles.actions}>
                {p.phone_number ? <Action gold Icon={Phone} label="Appeler" onPress={() => Linking.openURL(`tel:${p.phone_number}`)} /> : null}
                {whatsapp || p.phone_number ? (
                  <Action
                    Icon={MessageCircle}
                    label="Message"
                    onPress={() => Linking.openURL(whatsapp ? `https://wa.me/${whatsapp.value.replace(/^\+/, "")}` : `sms:${p.phone_number}`)}
                  />
                ) : null}
                {canEnrolParcel ? <Action Icon={Plus} label="Parcelle" onPress={enrol} /> : null}
              </View>
            </>
          ) : null}
        </View>
      </View>

      {error ? (
        <View style={[formColumn, { padding: 20, gap: 10 }]}>
          <Alert>{error}</Alert>
          <Button label="Réessayer" variant="secondary" onPress={load} />
        </View>
      ) : !p ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 32 }} />
      ) : (
        <View style={[formColumn, { paddingHorizontal: 20, marginTop: -46, gap: 20 }]}>
          <View style={styles.statCard}>
            <Stat value={parcels ? String(parcels.length) : "—"} label={parcels && parcels.length > 1 ? "Parcelles" : "Parcelle"} />
            <View style={styles.statLine} />
            <Stat value={parcels ? hectares(area) : "—"} label="Surface" />
            <View style={styles.statLine} />
            <Stat value={since} label="Rattaché" />
          </View>
          {nouveau ? <Alert tone="info">Producteur enrôlé. Enrôlez sa parcelle : elle recevra son AgroID et son QR code.</Alert> : null}

          {/* Ses parcelles : carte d'ensemble puis une carte par parcelle (AgroID, culture, NDVI). */}
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
              <T style={[styles.h2, { flex: 1 }]}>Ses parcelles</T>
              {canEnrolParcel ? (
                <Pressable onPress={enrol} accessibilityRole="button" hitSlop={8}>
                  <T style={{ color: colors.forest, fontSize: 15 }}>+ Enrôler</T>
                </Pressable>
              ) : null}
            </View>
            {onMap.length ? (
              <View style={styles.mapCard} accessibilityLabel={`Carte des ${onMap.length} parcelles de ${p.first_name}`}>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <ParcelMap
                    parcels={onMap}
                    base="satellite"
                    height={200}
                    still
                    tints={Object.fromEntries(onMap.map((m) => [m.id, "#FFD54F"]))}
                    creditOffset={0}
                    fitKey={onMap.map((m) => m.id).join(",")}
                  />
                </View>
              </View>
            ) : null}
            {(parcels ?? []).map((r, i) => {
              const veg = vegetation.byParcel[r.id];
              const ndvi = classOf("ndvi", veg?.ndvi_mean ?? null);
              const cached = mapped[i];
              return (
                <Pressable
                  key={r.id}
                  onPress={() => router.push(`/parcelles/${r.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.local_name || "Parcelle"}${r.agroid ? `, AgroID ${r.agroid}` : ", sans AgroID"}`}
                  style={({ pressed }) => [styles.parcel, pressed && { opacity: 0.85 }]}
                >
                  <View style={{ width: 92 }}>
                    <ParcelView parcel={cached} fallback={photoFor(`${veg?.crop ?? ""} ${r.local_name}`, i)} height={92} radius={18} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <T style={{ fontSize: 17, fontWeight: "600" }} numberOfLines={1}>
                      {r.local_name || "Parcelle sans nom"}
                    </T>
                    <View style={[styles.agroid, !r.agroid && { backgroundColor: colors.subtle }]}>
                      <Fingerprint size={14} color={r.agroid ? colors.gold : colors.muted} />
                      <T mono style={{ fontSize: 13, color: r.agroid ? "#fff" : colors.muted }} numberOfLines={1}>
                        {r.agroid ?? "AgroID en attente"}
                      </T>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      {r.current_area_m2 ? <T style={styles.meta}>{hectares(Number(r.current_area_m2))}</T> : null}
                      {veg?.crop ? (
                        <View style={styles.metaRow}>
                          <View style={[styles.dot, { backgroundColor: palette[veg.crop] ?? colors.leaf }]} />
                          <T style={styles.meta}>{veg.crop}</T>
                        </View>
                      ) : null}
                      {veg?.ndvi_mean !== null && veg?.ndvi_mean !== undefined ? (
                        <View style={styles.metaRow}>
                          <View style={[styles.dot, { backgroundColor: ndvi?.color ?? colors.muted }]} />
                          <T style={styles.meta}>{`NDVI ${formatIndex(veg.ndvi_mean)}`}</T>
                        </View>
                      ) : null}
                      {r.status !== "active" ? <Pill label="À valider" tone="warning" /> : null}
                    </View>
                  </View>
                  <ChevronRight size={20} color={colors.muted} />
                </Pressable>
              );
            })}
            {parcels && parcels.length === 0 ? (
              <SheetCard style={{ alignItems: "center" }}>
                <FieldArt kind="units" size={48} />
                <T style={{ fontSize: 16, fontWeight: "600" }}>Aucune parcelle pour le moment</T>
                <T style={{ color: colors.muted, textAlign: "center" }}>Chaque parcelle enrôlée reçoit son AgroID et son QR code.</T>
              </SheetCard>
            ) : null}
            {canEnrolParcel ? (
              <Pressable onPress={enrol} accessibilityRole="button" style={({ pressed }) => [styles.enrol, pressed && { opacity: 0.85 }]}>
                <Plus size={20} color="#fff" strokeWidth={2.4} />
                <T style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}>Enrôler une parcelle</T>
              </Pressable>
            ) : null}
          </View>

          <SheetCard>
            <CardHead art="shield" title="Accords et compte" />
            <View style={styles.consents}>
              <Pill label={p.sms_consent ? "SMS acceptés" : "Pas de SMS"} tone={p.sms_consent ? "success" : "neutral"} Icon={MessageSquareText} />
              <Pill label={p.has_account ? "A un compte" : "Pas de compte"} tone={p.has_account ? "success" : "neutral"} Icon={User} />
            </View>
          </SheetCard>
          <SmsConsentCard
            key={`${p.id}:${p.sms_consent}`}
            producerId={p.id}
            firstName={p.first_name}
            initial={Boolean(p.sms_consent)}
            hasPhone={Boolean(p.phone_number)}
            canEdit={canOpenAccount && p.status === "active"}
            workspace={workspace as string}
            onExpired={expire}
          />
          {canOpenAccount && p.status === "active" ? (
            <ProducerAccount producerId={p.id} firstName={p.first_name} hasAccount={Boolean(p.has_account)} workspace={workspace} onExpired={expire} />
          ) : null}

          <SheetCard>
            <CardHead art="farmer" title="Identité" />
            <View>
              {facts.map(([Icon, label, value], i) => (
                <View key={label} style={[styles.fact, i > 0 && styles.line]}>
                  <View style={styles.factIcon}>
                    <Icon size={18} color={colors.forest} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontSize: 13, color: colors.muted }}>{label}</T>
                    <T style={{ fontSize: 16, fontWeight: "500" }}>{value}</T>
                  </View>
                </View>
              ))}
            </View>
          </SheetCard>

          <SheetCard>
            <CardHead art="camera" title="Photo" />
            <View style={{ alignItems: "center" }}>
              <ProducerPhoto
                producerId={p.id}
                name={`${p.first_name} ${p.last_name}`}
                initials={initialsOf(p.first_name, p.last_name)}
                photo={p.photo}
                canAdd={canAddPhoto}
                onAdded={() => void load()}
              />
            </View>
          </SheetCard>

          <SheetCard>
            <CardHead art="notes" title="Contacts" />
            {p.contacts.length === 0 ? (
              <EmptyLine>Aucun contact enregistré.</EmptyLine>
            ) : (
              <View>
                {p.contacts.map((c, i) => {
                  const phoneLike = c.contact_type === "phone" || c.contact_type === "whatsapp";
                  const Icon = c.contact_type === "whatsapp" ? MessageCircle : Phone;
                  return (
                    <Pressable
                      key={c.id}
                      disabled={!phoneLike}
                      onPress={() => Linking.openURL(c.contact_type === "whatsapp" ? `https://wa.me/${c.value.replace(/^\+/, "")}` : `tel:${c.value}`)}
                      accessibilityRole={phoneLike ? "button" : undefined}
                      style={[styles.fact, i > 0 && styles.line]}
                    >
                      <View style={styles.factIcon}>
                        <Icon size={18} color={colors.forest} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontSize: 16, fontWeight: "500" }}>{phoneLike ? formatPhone(c.value) : c.value}</T>
                        <T style={{ fontSize: 13, color: colors.muted }}>
                          {c.is_primary ? "Principal · " : ""}
                          {phoneLike ? "Toucher pour appeler" : c.contact_type}
                        </T>
                      </View>
                      {phoneLike ? <ChevronRight size={18} color={colors.muted} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </SheetCard>

          <SheetCard>
            <CardHead art="place" title="Rattachement" />
            <View>
              {p.history.map((a, i) => (
                <View key={a.id} style={[styles.fact, i > 0 && styles.line]}>
                  <View style={[styles.ring, { borderColor: a.is_active ? colors.leaf : colors.lineStrong }]} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontSize: 16, fontWeight: "500" }}>
                      {RELATIONSHIP_LABELS[a.relationship_type ?? "member"]} {a.is_active ? "· en cours" : ""}
                    </T>
                    <T style={{ fontSize: 13, color: colors.muted }}>
                      Depuis le {formatDate(a.start_date)}
                      {a.end_date ? ` · jusqu'au ${formatDate(a.end_date)}` : ""}
                      {a.membership_number ? ` · n° ${a.membership_number}` : ""}
                    </T>
                  </View>
                </View>
              ))}
            </View>
          </SheetCard>
        </View>
      )}
    </ScrollView>
  );
}

function Action({ Icon, label, onPress, gold }: { Icon: typeof Phone; label: string; onPress: () => void; gold?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, gold && { backgroundColor: colors.gold }, pressed && { opacity: 0.85 }]}
    >
      <Icon size={20} color={gold ? colors.night : "#fff"} strokeWidth={2} />
      <T style={{ fontSize: 15, fontWeight: "600", color: gold ? colors.night : "#fff" }}>{label}</T>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }} accessible accessibilityLabel={`${label} : ${value}`}>
      <T style={{ fontSize: 20, fontWeight: "600" }}>{value}</T>
      <T style={{ fontSize: 13, color: colors.muted }}>{label}</T>
    </View>
  );
}

const SOFT = { shadowColor: "#1B1D1C", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 3 } as const;

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingBottom: 72 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  identity: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarRing: { borderRadius: 42, borderWidth: 3, borderColor: "rgba(255,255,255,0.4)" },
  name: { color: "#fff", fontSize: 26, fontWeight: "600", lineHeight: 31 },
  sub: { color: colors.onForestMuted, fontSize: 15 },
  code: { alignSelf: "flex-start", height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.14)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  statCard: { flexDirection: "row", alignItems: "center", backgroundColor: colors.canvas, borderRadius: 26, paddingVertical: 18, ...SOFT },
  statLine: { width: 1, height: 34, backgroundColor: colors.line },
  h2: { fontSize: 21, fontWeight: "500" },
  mapCard: { height: 200, borderRadius: 24, overflow: "hidden", backgroundColor: "#3B4A3C", ...SOFT },
  parcel: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.canvas, borderRadius: 24, padding: 10, paddingRight: 14, ...shadow.card },
  agroid: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.forest, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, maxWidth: "100%" },
  meta: { fontSize: 14, color: colors.muted },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  enrol: { height: 54, borderRadius: 27, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  consents: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  fact: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  factIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  ring: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, backgroundColor: colors.canvas, marginLeft: 11, marginRight: 11 },
});
