import { useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Bug, Check, ChevronLeft, Clock, Eye, Hand, Package, Phone, Repeat, ShieldAlert, ShieldCheck, Wheat, Wind } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ConfidenceRing, gestures } from "@/components/diag-ui";
import { FieldReportCard, PrecautionCard } from "@/components/diag-prudence";
import { bandTitleStyle } from "@/components/agent-ui";
import { Alert, T } from "@/components/ui";
import { ApiError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import { diagnosticTrack, doseForField } from "@/lib/producer-diag";
import { markThreadSeen } from "@/lib/producer-messages";
import type { components } from "@/lib/schema";
import { colors, shadow, radius } from "@/theme";

type Diagnostic = components["schemas"]["Diagnostic"];
type ContactOrg = components["schemas"]["ContactOrg"];

const GESTURE_ICONS: LucideIcon[] = [Hand, Eye, ShieldCheck];

/**
 * Le diagnostic vu par le producteur (lot 20C, maquettes « Diagnostic », « Résultat » et
 * « Réponse de l'agronome ») : où en est sa demande, les premiers gestes quand l'IA est sûre (75 %
 * et plus, jamais de produit), puis la réponse de l'agronome avec la dose pour tout son champ, et
 * « J'ai traité ». Les pistes de l'IA et ses pourcentages ne sont montrés qu'à l'agent.
 */
export function ProducerDiagnostic({
  d,
  workspace,
  onReload,
  onExpired,
}: {
  d: Diagnostic;
  workspace: string;
  onReload: (network?: boolean) => Promise<void> | void;
  onExpired: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [agentPhone, setAgentPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void cachedGet<ContactOrg[]>(api, "/api/v1/me/contacts/", { workspace })
      .then((r) => setAgentPhone(r.data.flatMap((o) => o.agents)[0]?.phone ?? null))
      .catch(() => undefined);
  }, [workspace]);

  // Lot 20D : la réponse ouverte n'est plus « nouvelle » dans Messages.
  useEffect(() => {
    if (d.status === "validated" || d.status === "rejected") void markThreadSeen(`diag:${d.id}`, d.reviewed_at ?? d.created_at);
  }, [d.id, d.status, d.reviewed_at, d.created_at]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/aide"));
  const answered = d.status === "validated" && d.issue;
  const area = d.parcel_area_ha != null ? Number(d.parcel_area_ha) : null;
  const place = [d.crop, d.parcel.local_name || d.parcel.agroid].filter(Boolean).join(" · ");

  async function treated() {
    setBusy(true);
    setError(null);
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "diagnostic_treated",
        params: { diagnostic: d.id },
        payload: { treated_on: new Date().toISOString().slice(0, 10) },
        label: `Traitement fait · ${d.issue?.name_fr ?? "diagnostic"}`,
      });
      setQueued(sent.kind !== "applied");
      await onReload(sent.kind === "applied");
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpired();
      setError(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  // ── Réponse de l'agronome ──────────────────────────────────────────────
  if (answered) {
    const product = d.products[0];
    const forField = product ? doseForField(product.dose, area) : null;
    const done = Boolean(d.treated_at) || queued;
    const steps = [...gestures(d.advice), ...gestures(d.protocol?.cultural_control)];
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
            <View style={[formColumn, { gap: 16 }]}>
              <Header title="Réponse de l'agronome" onBack={back} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                <View style={styles.issue}>
                  <Bug size={38} color={colors.gold} strokeWidth={1.8} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <T style={styles.title} numberOfLines={2}>
                    {d.issue?.name_fr}
                  </T>
                  <View style={styles.verified}>
                    <ShieldCheck size={14} color={colors.night} strokeWidth={2.4} />
                    <T style={{ color: colors.night, fontSize: 12, fontWeight: "500" }}>Vérifié</T>
                  </View>
                </View>
              </View>
              {place ? <T style={styles.sub}>{place}</T> : null}
            </View>
          </View>

          <View style={[formColumn, { paddingHorizontal: 18, marginTop: -30, gap: 12 }]}>
            {error ? <Alert>{error}</Alert> : null}
            {product ? (
              <View style={styles.card}>
                <Row
                  Icon={Package}
                  big={forField ?? product.dose}
                  sub={forField ? `Pour tout votre champ · ${product.name} (${product.dose})` : product.name}
                  first
                />
                {d.protocol?.treatment_duration ? <Row Icon={Repeat} big={d.protocol.treatment_duration} sub="Durée du traitement" /> : null}
                {product.pre_harvest_days != null ? (
                  <Row Icon={Wheat} big={`Récolter après ${product.pre_harvest_days} jours`} sub="Après le dernier traitement" />
                ) : null}
              </View>
            ) : null}
            {product ? (
              <View style={{ flexDirection: "row", gap: 8 }} accessibilityLabel="Protégez-vous : gants, masque, lunettes, pas de vent">
                {(
                  [
                    [Hand, "Gants"],
                    [ShieldAlert, "Masque"],
                    [Eye, "Lunettes"],
                    [Wind, "Sans vent"],
                  ] as const
                ).map(([Icon, label]) => (
                  <View key={label} style={styles.ppe}>
                    <Icon size={24} color={colors.danger} strokeWidth={2.2} />
                    <T style={{ fontSize: 11, fontWeight: "500", color: colors.danger }}>{label}</T>
                  </View>
                ))}
              </View>
            ) : null}
            {steps.length ? (
              <View style={styles.card}>
                {steps.map((g, i) => (
                  <Row key={`${i}-${g}`} Icon={Check} big={g} first={i === 0} small />
                ))}
              </View>
            ) : null}
            {product?.safety_note ? <T style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>{product.safety_note}</T> : null}
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
            {agentPhone ? (
              <Pressable onPress={() => void Linking.openURL(`tel:${agentPhone}`)} accessibilityRole="button" accessibilityLabel="Appeler mon agent" style={styles.call}>
                <Phone size={24} color={colors.forest} />
              </Pressable>
            ) : null}
            {done ? (
              <View style={[styles.cta, { backgroundColor: colors.brand50 }]}>
                <Check size={22} color={colors.success} strokeWidth={2.6} />
                <T style={{ color: colors.success, fontSize: 17, fontWeight: "600" }}>
                  {d.treated_at ? `Traité le ${new Date(d.treated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : "Traité · envoi au retour du réseau"}
                </T>
              </View>
            ) : (
              <Pressable onPress={() => void treated()} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.cta, pressed && { opacity: 0.88 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Check size={22} color="#fff" strokeWidth={2.6} />}
                <T style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>{product ? "J'ai traité" : "C'est fait"}</T>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  // ── Résultat fiable de l'IA (75 % et plus) : premiers gestes, sans produit ──
  if (d.provisional) {
    const first = gestures(d.provisional.advice).slice(0, 3);
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={[formColumn, { gap: 16 }]}>
            <Header title="Résultat" onBack={back} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              {d.ai?.confidence != null ? <ConfidenceRing value={d.ai.confidence} color="#7FD18A" size={86} /> : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={styles.title} numberOfLines={2}>
                  {d.provisional.issue}
                </T>
                {place ? <T style={styles.sub}>{place}</T> : null}
              </View>
            </View>
          </View>
        </View>
        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -26, gap: 12 }]}>
          <T style={{ fontSize: 17, fontWeight: "600", marginTop: 34 }}>À faire maintenant</T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {first.map((g, i) => {
              const Icon = GESTURE_ICONS[i] ?? Check;
              return (
                <View key={`${i}-${g}`} style={styles.gesture}>
                  <View style={styles.gIcon}>
                    <Icon size={22} color={colors.forest} strokeWidth={2} />
                  </View>
                  <T style={{ fontSize: 13, fontWeight: "500", textAlign: "center" }} numberOfLines={4}>
                    {g}
                  </T>
                </View>
              );
            })}
          </View>
          <View style={styles.wait}>
            <View style={styles.waitIcon}>
              <ShieldAlert size={22} color={colors.warning} />
            </View>
            <T style={{ flex: 1, fontSize: 15, fontWeight: "600", color: colors.warning }}>Produit de traitement : après l&apos;agronome</T>
          </View>
          <Refresh onPress={() => void onReload()} />
        </View>
      </ScrollView>
    );
  }

  // ── Rejet ──────────────────────────────────────────────────────────────
  if (d.status === "rejected") {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={formColumn}>
            <Header title="Diagnostic" onBack={back} />
            <T style={[styles.title, { marginTop: 18 }]}>Pas de diagnostic possible</T>
          </View>
        </View>
        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -26, gap: 12 }]}>
          <View style={[styles.card, { padding: 18, marginTop: 30 }]}>
            <T style={{ fontSize: 16, lineHeight: 23 }}>{d.advice || "Reprenez une photo plus nette, de près, à la lumière du jour."}</T>
          </View>
          <Pressable onPress={() => router.replace("/maladie")} accessibilityRole="button" style={styles.cta}>
            <T style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>Reprendre une photo</T>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // ── En examen ──────────────────────────────────────────────────────────
  const track = diagnosticTrack(d.status);
  const analysing = d.status === "queued" || d.status === "analysing";
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <View style={[styles.band, { paddingTop: insets.top + 18, paddingBottom: 70 }]}>
        <View style={[formColumn, { gap: 12, alignItems: "center" }]}>
          <View style={{ alignSelf: "stretch" }}>
            <Header title="Diagnostic" onBack={back} />
          </View>
          <Image source={require("../../assets/brand/fary.png")} style={{ width: 120, height: 120 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
          <T style={[styles.title, { textAlign: "center" }]}>{analysing ? "Fary regarde votre photo" : "L'agronome regarde votre photo"}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Clock size={16} color={colors.onForestMuted} />
            <T style={{ color: colors.onForestMuted, fontWeight: "600" }}>Réponse sous 24 h</T>
          </View>
        </View>
      </View>
      <View style={[formColumn, { paddingHorizontal: 18, marginTop: -44, gap: 14 }]}>
        <View style={[styles.card, { flexDirection: "row", paddingVertical: 16 }]} accessibilityLabel={track.map((t) => `${t.label} ${t.state === "done" ? "fait" : t.state === "now" ? "en cours" : "à venir"}`).join(", ")}>
          {track.map((t) => (
            <View key={t.label} style={{ flex: 1, alignItems: "center", gap: 6 }}>
              <View style={[styles.node, t.state === "done" && { backgroundColor: colors.leaf }, t.state === "now" && { backgroundColor: colors.gold, borderWidth: 4, borderColor: "#FCEFC7" }]}>
                {t.state === "done" ? <Check size={20} color="#fff" strokeWidth={3} /> : t.state === "now" ? <Eye size={20} color={colors.night} /> : <Clock size={18} color="#8A9AA6" />}
              </View>
              <T style={{ fontSize: 12, fontWeight: "500", color: t.state === "next" ? "#8A9AA6" : colors.ink }}>{t.label}</T>
            </View>
          ))}
        </View>
        {d.precaution ? null : (
          <>
        <T style={{ fontSize: 17, fontWeight: "600" }}>En attendant</T>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={styles.gesture}>
            <View style={[styles.gIcon, { backgroundColor: colors.dangerBg }]}>
              <ShieldAlert size={22} color={colors.danger} />
            </View>
            <T style={{ fontSize: 14, fontWeight: "600", textAlign: "center" }}>Aucun produit</T>
          </View>
          <View style={styles.gesture}>
            <View style={styles.gIcon}>
              <Eye size={22} color={colors.forest} />
            </View>
            <T style={{ fontSize: 14, fontWeight: "600", textAlign: "center" }}>Surveillez les plants voisins</T>
          </View>
        </View>
          </>
        )}
        {d.precaution ? <PrecautionCard precaution={d.precaution} /> : null}
        {!analysing && d.crop_check?.status !== "mismatch" ? (
          <FieldReportCard key={d.field_report?.at ?? "new"} d={d} workspace={workspace} onSaved={() => void onReload()} onExpired={onExpired} />
        ) : null}
        <Refresh onPress={() => void onReload()} />
      </View>
    </ScrollView>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Retour" style={styles.round}>
        <ChevronLeft size={24} color="#fff" />
      </Pressable>
      <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
        {title}
      </T>
    </View>
  );
}

function Row({ Icon, big, sub, first, small }: { Icon: LucideIcon; big: string; sub?: string; first?: boolean; small?: boolean }) {
  return (
    <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: colors.line }]}>
      <View style={styles.rIcon}>
        <Icon size={22} color={colors.forest} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: small ? 15 : 19, fontWeight: "600", lineHeight: small ? 21 : 24 }}>{big}</T>
        {sub ? <T style={{ fontSize: 13, fontWeight: "500", color: colors.muted }}>{sub}</T> : null}
      </View>
    </View>
  );
}

function Refresh({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ alignSelf: "center", padding: 12 }}>
      <T style={{ color: colors.forest, fontWeight: "600" }}>Actualiser</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 52 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  title: { color: "#fff", fontSize: 26, fontWeight: "600" },
  sub: { color: colors.onForestMuted, fontSize: 14, fontWeight: "600", marginTop: 4 },
  issue: { width: 84, height: 84, borderRadius: 24, borderWidth: 3, borderColor: "#fff", backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" },
  verified: { alignSelf: "flex-start", height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "#7FD18A", flexDirection: "row", alignItems: "center", gap: 5 },
  card: { backgroundColor: colors.canvas, borderRadius: 26, paddingHorizontal: 14, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  ppe: { flex: 1, height: 64, borderRadius: 20, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center", gap: 4 },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  call: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  cta: { flex: 1, height: 64, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  gesture: { flex: 1, minHeight: 120, borderRadius: 24, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 8, padding: 10, ...shadow.card },
  gIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  wait: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, backgroundColor: colors.warningBg, padding: 14 },
  waitIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  node: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#EDF1EE", alignItems: "center", justifyContent: "center" },
});
