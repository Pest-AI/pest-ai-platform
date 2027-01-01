import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Check,
  CircleCheck,
  ClipboardCheck,
  Clock,
  Eye,
  Hand,
  Hourglass,
  Package,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  Wind,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand, Panel, Pill } from "@/components/agent-ui";
import { CandidateBar, ConfidenceRing, GestureRow, TrackStep, gestures } from "@/components/diag-ui";
import { FieldReportCard, PrecautionCard } from "@/components/diag-prudence";
import { FieldHelp } from "@/components/field-help";
import { Alert, Button, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { diagnosticState } from "@/lib/diagnostics";
import type { Suggestion } from "@/lib/field-guide";
import { loadHelp } from "@/lib/field-help-store";
import { submit as submitOp } from "@/lib/outbox";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import type { components } from "@/lib/schema";
import { ProducerDiagnostic } from "@/components/producer-diagnostic";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

type Diag = components["schemas"]["Diagnostic"];

/** Une demande : culture à confirmer, premiers conseils sans produit, puis la réponse validée. */
export default function DiagnosticScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Diag | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [help, setHelp] = useState<Suggestion[] | null>(null);
  const [queued, setQueued] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspace || !id) return;
    try {
      const r = await cachedGet<Diag>(api, `/api/v1/diagnostics/${id}/`, {
        workspace,
      });
      setD(r.data);
      setHelp(await loadHelp(r.data.observation));
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(
        e instanceof NetworkError
          ? "Pas de réseau, et cette demande n'est pas encore sur le téléphone."
          : "Demande introuvable.",
      );
    }
  }, [workspace, id, expire]);

  useEffect(() => {
    void load();
  }, [load]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  // Lot 20C : le producteur a sa propre vue (sans les pistes ni les pourcentages de l'IA).
  if (workspace === "personal" && d) return <ProducerDiagnostic d={d} workspace={workspace} onReload={() => load()} onExpired={expire} />;
  if (!workspace) return <Redirect href="/espaces" />;

  async function answer(
    choice: "correct" | "confirm" | "detach",
    label: string,
  ) {
    if (!workspace || !id) return;
    setBusy(choice);
    setError(null);
    try {
      // Par la file d'envoi : sans réseau, la réponse part au retour du réseau.
      const sent = await submitOp(api, {
        workspace,
        entity_type: "diagnostic_crop",
        params: { diagnostic: id },
        payload: { choice },
        label: `Culture : ${label}`,
      });
      if (sent.kind === "applied") await load();
      else setQueued(label);
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setError(e instanceof ApiError ? e.message : "Réponse impossible.");
    } finally {
      setBusy(null);
    }
  }

  const state = d ? diagnosticState(d) : null;
  const check = d?.crop_check;
  const protocol = d?.protocol;
  const ai = d?.ai;
  const pending = d ? d.status === "queued" || d.status === "analysing" || d.status === "to_review" : false;
  const analysing = d ? d.status === "queued" || d.status === "analysing" : false;
  // En-tête : réponse de l'agronome, sinon ce que l'IA a vu.
  const title = d
    ? d.status === "validated" && d.issue
      ? d.issue.name_fr
      : d.status === "rejected"
        ? "Pas de diagnostic"
        : d.provisional
          ? `${d.provisional.issue} probable`
          : analysing
            ? "Analyse en cours"
            : "En examen"
    : "Diagnostic";
  const ringColor = ai?.confidence != null && ai.confidence >= ai.threshold ? "#7FD18A" : "#FFE08A";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <GreenBand bottom={28}>
        <View style={[formColumn, { width: "100%" }]}>
          <BandTitle
            title={d?.parcel.local_name || d?.crop || "Diagnostic"}
            subtitle={
              d
                ? [d.crop, d.plant_part_label, new Date(d.created_at).toLocaleDateString("fr-FR")].filter(Boolean).join(" · ")
                : undefined
            }
            onBack={() => (router.canGoBack() ? router.back() : router.replace("/diagnostic"))}
          />
          {d ? (
            <View style={styles.hero}>
              {d.status === "validated" ? (
                <View style={styles.verified}>
                  <ShieldCheck size={32} color={colors.night} strokeWidth={2} />
                </View>
              ) : ai?.confidence != null ? (
                <ConfidenceRing value={ai.confidence} color={ringColor} />
              ) : (
                <View style={styles.verified}>
                  <Hourglass size={30} color={colors.night} strokeWidth={2} />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                <T style={styles.heroTitle} numberOfLines={3}>
                  {title}
                </T>
                <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                  {d.status === "validated" ? (
                    <Pill label="Vérifié par l'agronome" tone="success" Icon={ShieldCheck} />
                  ) : d.provisional ? (
                    <Pill label="Fiable" tone="success" Icon={CircleCheck} />
                  ) : state ? (
                    <Pill label={state.label} tone={state.tone === "neutral" ? "neutral" : state.tone} />
                  ) : null}
                  {protocol?.severity_label ? <Pill label={`Gravité ${protocol.severity_label.toLowerCase()}`} tone="warning" /> : null}
                </View>
              </View>
            </View>
          ) : null}
          {d && pending && !d.provisional ? (
            <View style={{ marginTop: 16 }}>
              <TrackStep done title="Photos envoyées" sub={new Date(d.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} />
              <TrackStep done={!analysing} title="Analyse de l'IA" sub={analysing ? "En cours…" : "Pas assez sûre : l'agronome regarde"} />
              <TrackStep done={false} title="Agronome" sub="Réponse en attente" last />
            </View>
          ) : null}
        </View>
      </GreenBand>

      <View style={[formColumn, { paddingHorizontal: 20, paddingTop: 16, gap: 14 }]}>
        {error ? <Alert>{error}</Alert> : null}
        {!d && !error ? <ActivityIndicator color={colors.forest} /> : null}
        {d ? (
          <>
            {d.detached ? <Alert tone="info">Diagnostic à part : il n&apos;entre pas dans l&apos;historique de la parcelle.</Alert> : null}
            {queued ? <Alert tone="info">Réponse « {queued} » gardée sur le téléphone : elle partira au retour du réseau.</Alert> : null}

            {!queued && check?.status === "mismatch" && pending ? (
              <Panel style={{ gap: 12, borderWidth: 2, borderColor: colors.gold }}>
                <T style={{ fontSize: 17, fontWeight: "600" }}>Quelle est cette plante ?</T>
                <T style={{ lineHeight: 21 }}>
                  La photo semble montrer <T style={{ fontWeight: "600" }}>{(check.detected_crop ?? "une autre plante").toLowerCase()}</T>, mais la
                  parcelle est en <T style={{ fontWeight: "600" }}>{(check.declared_crop ?? "—").toLowerCase()}</T>.
                </T>
                {check.detected_crop ? (
                  <Button
                    label={`La plante est : ${check.detected_crop.toLowerCase()}`}
                    loading={busy === "correct"}
                    disabled={Boolean(busy)}
                    onPress={() => void answer("correct", check.detected_crop ?? "")}
                  />
                ) : null}
                <Button
                  label={`La plante est : ${(check.declared_crop ?? "la culture déclarée").toLowerCase()}`}
                  variant="secondary"
                  loading={busy === "confirm"}
                  disabled={Boolean(busy)}
                  onPress={() => void answer("confirm", check.declared_crop ?? "")}
                />
                <Button
                  label="Une autre plante : diagnostic à part"
                  variant="secondary"
                  loading={busy === "detach"}
                  disabled={Boolean(busy)}
                  onPress={() => void answer("detach", "diagnostic à part")}
                />
              </Panel>
            ) : null}

            {d.status === "validated" && d.issue ? (
              <>
                {d.products.map((p) => (
                  <Panel key={p.id} style={{ gap: 2, paddingVertical: 8 }}>
                    <View style={styles.cardHead}>
                      <Package size={20} color={colors.forest} />
                      <T style={{ fontSize: 16, fontWeight: "600", flex: 1 }}>Produit homologué</T>
                    </View>
                    <T style={{ fontSize: 19, fontWeight: "600" }}>{p.name}</T>
                    <T style={{ fontSize: 13, fontWeight: "600", color: colors.muted, marginBottom: 6 }}>
                      {[p.active_ingredients, p.registration_number ? `Homologation ${p.registration_number}` : null].filter(Boolean).join(" · ")}
                    </T>
                    <KeyValue label="Dose" value={p.dose} first />
                    {p.pre_harvest_days != null ? <KeyValue label="Avant la récolte" value={`Attendre ${p.pre_harvest_days} jours`} /> : null}
                    {protocol?.treatment_duration ? <KeyValue label="Durée" value={protocol.treatment_duration} /> : null}
                    {p.safety_note ? <T style={{ color: colors.muted, fontSize: 13, marginTop: 6 }}>{p.safety_note}</T> : null}
                  </Panel>
                ))}
                {d.products.length ? (
                  <View style={styles.ppe} accessibilityLabel="Protections : gants, masque, lunettes, traiter sans vent">
                    {(
                      [
                        [Hand, "Gants"],
                        [ShieldCheck, "Masque"],
                        [Eye, "Lunettes"],
                        [Wind, "Sans vent"],
                      ] as const
                    ).map(([Icon, label]) => (
                      <View key={label} style={styles.ppeItem}>
                        <Icon size={20} color={colors.danger} strokeWidth={2.2} />
                        <T style={{ fontSize: 11, fontWeight: "600", color: colors.danger }}>{label}</T>
                      </View>
                    ))}
                  </View>
                ) : null}
                {gestures(d.advice).length || protocol?.cultural_control ? (
                  <Panel style={{ paddingVertical: 4 }}>
                    <View style={[styles.cardHead, { height: 46 }]}>
                      <ClipboardCheck size={20} color={colors.forest} />
                      <T style={{ fontSize: 16, fontWeight: "600", flex: 1 }}>Avec le traitement</T>
                    </View>
                    {[...gestures(d.advice), ...gestures(protocol?.cultural_control)].map((g, i) => (
                      <GestureRow key={`${i}-${g}`} text={g} Icon={Check} first={i === 0} />
                    ))}
                  </Panel>
                ) : null}
                {protocol ? (
                  <Panel style={{ gap: 10 }}>
                    <Line label="Urgence" value={[protocol.urgency_label, protocol.intervention_delay].filter(Boolean).join(" · ")} />
                    <Line label="Prévention" value={protocol.prevention} />
                    <Line label="Option biologique" value={protocol.biological_option} />
                    <Line label="Suivi" value={protocol.monitoring} />
                    <Line label="Sécurité" value={protocol.safety_note} />
                  </Panel>
                ) : null}
              </>
            ) : d.status === "rejected" ? (
              <Panel style={{ gap: 8 }}>
                <T style={{ fontWeight: "600" }}>Pas de diagnostic possible</T>
                <T style={{ lineHeight: 21 }}>{d.advice}</T>
              </Panel>
            ) : d.provisional ? (
              <>
                <Panel style={{ paddingVertical: 4 }}>
                  <View style={[styles.cardHead, { height: 46 }]}>
                    <ShieldCheck size={20} color={colors.forest} />
                    <T style={{ fontSize: 16, fontWeight: "600", flex: 1 }}>À faire tout de suite</T>
                    <Pill label="Sans produit" tone="success" />
                  </View>
                  {gestures(d.provisional.advice).map((g, i) => (
                    <GestureRow key={`${i}-${g}`} text={g} Icon={Check} first={i === 0} />
                  ))}
                </Panel>
                <View style={styles.waitProduct}>
                  <View style={styles.waitIcon}>
                    <Package size={22} color={colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontSize: 15, fontWeight: "600" }}>Produit et dose</T>
                    <T style={{ fontSize: 13, fontWeight: "600", color: colors.warning }}>L&apos;agronome valide et précise le traitement</T>
                  </View>
                  <Clock size={22} color={colors.warning} />
                </View>
              </>
            ) : check?.status !== "mismatch" ? (
              <>
                {ai && ai.candidates.length ? (
                  <Panel style={{ paddingVertical: 4 }}>
                    <View style={[styles.cardHead, { height: 46 }]}>
                      <ScanEye size={20} color={colors.forest} />
                      <T style={{ fontSize: 16, fontWeight: "600", flex: 1 }}>Pistes de l&apos;IA</T>
                    </View>
                    {ai.candidates.map((c, i) => (
                      <CandidateBar key={c.name} name={c.name} value={c.confidence} first={i === 0} />
                    ))}
                  </Panel>
                ) : null}
                {d.precaution ? <PrecautionCard precaution={d.precaution} /> : null}
                <View style={styles.notice}>
                  <ShieldCheck size={20} color={colors.forest} />
                  <T style={{ flex: 1, fontWeight: "600", lineHeight: 20 }}>
                    {d.waiting_label || "En cours d'examen par un agronome."} Aucun produit avant sa réponse.
                  </T>
                </View>
              </>
            ) : null}
            {pending && !analysing && check?.status !== "mismatch" && workspace ? (
              <FieldReportCard key={d.field_report?.at ?? "new"} d={d} workspace={workspace} onSaved={() => void load()} onExpired={expire} />
            ) : null}
            {help && pending && !d.provisional ? <FieldHelp items={help} asked /> : null}
            <Button label="Actualiser" variant="secondary" icon={<RefreshCw size={18} color={colors.forest} />} onPress={() => void load()} />
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

function KeyValue({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.kv, !first && { borderTopWidth: 1, borderTopColor: colors.line }]}>
      <T style={{ color: colors.muted, fontWeight: "600", fontSize: 14 }}>{label}</T>
      <T style={{ fontWeight: "600", fontSize: 15, flexShrink: 1, textAlign: "right" }}>{value}</T>
    </View>
  );
}

function Line({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <T style={{ fontSize: 12, fontWeight: "600", color: colors.muted }}>
        {label}
      </T>
      <T style={{ lineHeight: 21 }}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16 },
  heroTitle: { color: "#fff", fontSize: 24, fontWeight: "600", lineHeight: 29 },
  verified: { width: 72, height: 72, borderRadius: 24, backgroundColor: "#7FD18A", alignItems: "center", justifyContent: "center" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  kv: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 46 },
  ppe: { flexDirection: "row", gap: 6 },
  ppeItem: { flex: 1, height: 58, borderRadius: radius.lg, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center", gap: 3 },
  waitProduct: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: radius.xl, backgroundColor: colors.warningBg, padding: 14 },
  waitIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" },
  notice: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: radius.lg, backgroundColor: colors.brand50, padding: 14 },
});
