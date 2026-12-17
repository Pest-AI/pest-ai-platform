import * as Linking from "expo-linking";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  CalendarDays,
  ChevronRight,
  Footprints,
  Languages,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Plus,
  User,
  Users,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, IconBox, Initials, Panel, Pill, SectionTitle } from "@/components/agent-ui";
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
import { colors, radius } from "@/theme";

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

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <GreenBand bottom={p ? 56 : 24}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle title={p ? "" : "Fiche producteur"} onBack={() => router.back()} />
          {p ? (
            <>
              <View style={styles.identity}>
                <View style={styles.avatarRing}>
                  <Initials text={initialsOf(p.first_name, p.last_name)} seed={p.id} size={68} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={styles.name} numberOfLines={2}>
                    {p.first_name} {p.last_name}
                  </T>
                  <T style={styles.sub} numberOfLines={1}>
                    {[p.locality_text, LANGUAGE_LABELS[p.preferred_language ?? "fr"]].filter(Boolean).join(" · ")}
                  </T>
                  <View style={styles.code}>
                    <T mono style={{ color: "#fff", fontSize: 12 }} accessibilityLabel={`Identifiant producteur ${p.producer_code}`}>
                      {p.producer_code}
                    </T>
                  </View>
                </View>
              </View>
              <View style={styles.actions}>
                {p.phone_number ? (
                  <Action gold Icon={Phone} label="Appeler" onPress={() => Linking.openURL(`tel:${p.phone_number}`)} />
                ) : null}
                {whatsapp || p.phone_number ? (
                  <Action
                    Icon={MessageCircle}
                    label="Message"
                    onPress={() =>
                      Linking.openURL(whatsapp ? `https://wa.me/${whatsapp.value.replace(/^\+/, "")}` : `sms:${p.phone_number}`)
                    }
                  />
                ) : null}
                {canEnrolParcel ? (
                  <Action
                    Icon={Footprints}
                    label="Parcelle"
                    onPress={() => router.push({ pathname: "/parcelles/nouvelle", params: { producteur: p.id } })}
                  />
                ) : null}
              </View>
            </>
          ) : null}
        </View>
      </GreenBand>

      {error ? (
        <View style={[formColumn, { padding: 20, gap: 10 }]}>
          <Alert>{error}</Alert>
          <Button label="Réessayer" variant="secondary" onPress={load} />
        </View>
      ) : !p ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 32 }} />
      ) : (
        <View style={[formColumn, { paddingHorizontal: 20, marginTop: -30, gap: 14 }]}>
          <View style={styles.statRow}>
            <Stat value={parcels ? String(parcels.length) : "—"} label={parcels && parcels.length > 1 ? "Parcelles" : "Parcelle"} />
            <Stat value={parcels ? hectares(area) : "—"} label="Surface" />
            <Stat value={since} label="Rattaché" />
          </View>
          {nouveau ? <Alert tone="info">Producteur enrôlé.</Alert> : null}

          <SectionTitle>Ses parcelles</SectionTitle>
          {(parcels ?? []).map((r) => (
            <Pressable
              key={r.id}
              onPress={() => router.push(`/parcelles/${r.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${r.local_name || "Parcelle"}${r.agroid ? `, ${r.agroid}` : ""}`}
              style={({ pressed }) => [styles.parcel, pressed && { opacity: 0.8 }]}
            >
              <IconBox Icon={Footprints} size={48} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
                  {r.local_name || "Parcelle sans nom"}
                </T>
                <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                  {[r.agroid ?? "Sans AgroID", r.current_area_m2 ? hectares(Number(r.current_area_m2)) : null].filter(Boolean).join(" · ")}
                </T>
              </View>
              {r.status !== "active" ? <Pill label="À valider" tone="warning" /> : null}
              <ChevronRight size={20} color={colors.muted} />
            </Pressable>
          ))}
          {parcels && parcels.length === 0 ? <T style={{ color: colors.muted, fontWeight: "700" }}>Aucune parcelle pour le moment.</T> : null}
          {canEnrolParcel ? (
            <Pressable
              onPress={() => router.push({ pathname: "/parcelles/nouvelle", params: { producteur: p.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dashed, pressed && { opacity: 0.7 }]}
            >
              <Plus size={20} color={colors.forest} strokeWidth={2.4} />
              <T style={{ color: colors.forest, fontWeight: "700", fontSize: 15 }}>Enrôler une parcelle</T>
            </Pressable>
          ) : null}

          <SectionTitle>Accords et compte</SectionTitle>
          <View style={styles.consents}>
            <Pill label={p.sms_consent ? "SMS acceptés" : "Pas de SMS"} tone={p.sms_consent ? "success" : "neutral"} Icon={MessageSquareText} />
            <Pill label={p.has_account ? "A un compte" : "Pas de compte"} tone={p.has_account ? "success" : "neutral"} Icon={User} />
          </View>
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

          <SectionTitle>Photo</SectionTitle>
          <Panel style={{ alignItems: "center", paddingVertical: 20 }}>
            <ProducerPhoto
              producerId={p.id}
              name={`${p.first_name} ${p.last_name}`}
              initials={initialsOf(p.first_name, p.last_name)}
              photo={p.photo}
              canAdd={canAddPhoto}
              onAdded={() => void load()}
            />
          </Panel>

          <SectionTitle>Identité</SectionTitle>
          <Panel style={{ paddingVertical: 4 }}>
            {facts.map(([Icon, label, value], i) => (
              <View key={label} style={[styles.fact, i > 0 && styles.line]}>
                <Icon size={20} color={colors.leaf} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>{label}</T>
                  <T style={{ fontSize: 15, fontWeight: "700" }}>{value}</T>
                </View>
              </View>
            ))}
          </Panel>

          <SectionTitle>Contacts</SectionTitle>
          <Panel style={{ paddingVertical: 4 }}>
            {p.contacts.length === 0 ? (
              <T style={{ color: colors.muted, paddingVertical: 12 }}>Aucun contact enregistré.</T>
            ) : (
              p.contacts.map((c, i) => {
                const phoneLike = c.contact_type === "phone" || c.contact_type === "whatsapp";
                return (
                  <Pressable
                    key={c.id}
                    disabled={!phoneLike}
                    onPress={() => Linking.openURL(c.contact_type === "whatsapp" ? `https://wa.me/${c.value.replace(/^\+/, "")}` : `tel:${c.value}`)}
                    accessibilityRole={phoneLike ? "button" : undefined}
                    style={[styles.fact, i > 0 && styles.line]}
                  >
                    <IconBox Icon={c.contact_type === "whatsapp" ? MessageCircle : Phone} size={40} />
                    <View style={{ flex: 1 }}>
                      <T mono style={{ fontSize: 15 }}>
                        {phoneLike ? formatPhone(c.value) : c.value}
                      </T>
                      <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>
                        {c.is_primary ? "Principal · " : ""}
                        {phoneLike ? "Toucher pour appeler" : c.contact_type}
                      </T>
                    </View>
                  </Pressable>
                );
              })
            )}
          </Panel>

          <SectionTitle>Rattachement</SectionTitle>
          <Panel style={{ paddingVertical: 4 }}>
            {p.history.map((a, i) => (
              <View key={a.id} style={[styles.fact, i > 0 && styles.line]}>
                <View style={[styles.dot, { borderColor: a.is_active ? colors.leaf : colors.lineStrong }]} />
                <View>
                  <T style={{ fontSize: 15, fontWeight: "700" }}>
                    {RELATIONSHIP_LABELS[a.relationship_type ?? "member"]} {a.is_active ? "· en cours" : ""}
                  </T>
                  <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }}>
                    Depuis le {formatDate(a.start_date)}
                    {a.end_date ? ` · jusqu'au ${formatDate(a.end_date)}` : ""}
                    {a.membership_number ? ` · n° ${a.membership_number}` : ""}
                  </T>
                </View>
              </View>
            ))}
          </Panel>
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
      <T style={{ fontSize: 14, fontWeight: "700", color: gold ? colors.night : "#fff" }}>{label}</T>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`${label} : ${value}`}>
      <T style={{ fontSize: 19, fontWeight: "700" }}>{value}</T>
      <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted, marginTop: 2 }}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 },
  avatarRing: { borderRadius: 40, borderWidth: 3, borderColor: "#fff" },
  name: { color: "#fff", fontSize: 24, fontWeight: "700" },
  sub: { color: colors.onForestMuted, fontSize: 14, fontWeight: "700", marginTop: 3 },
  code: { alignSelf: "flex-start", marginTop: 6, height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.14)", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 8, marginTop: 18 },
  action: {
    flex: 1,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: "rgba(255,255,255,0.14)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  statRow: {
    flexDirection: "row",
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    paddingVertical: 14,
    shadowColor: colors.night,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  parcel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    padding: 12,
  },
  dashed: {
    height: 52,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  consents: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  fact: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, backgroundColor: colors.canvas, marginLeft: 2 },
});
