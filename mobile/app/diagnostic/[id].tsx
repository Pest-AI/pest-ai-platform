import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  CircleCheck,
  Hourglass,
  ShieldAlert,
  Sprout,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FieldHelp } from "@/components/field-help";
import { Alert, Button, Card, StatusPill, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { diagnosticState } from "@/lib/diagnostics";
import type { Suggestion } from "@/lib/field-guide";
import { loadHelp } from "@/lib/field-help-store";
import { submit as submitOp } from "@/lib/outbox";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import type { components } from "@/lib/schema";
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

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={[
        formColumn,
        {
          padding: 16,
          paddingTop: insets.top + 12,
          gap: 14,
          paddingBottom: 120,
        },
      ]}
    >
      <View style={styles.bar}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/diagnostic")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T
          style={{ fontSize: 20, fontWeight: "700", flex: 1 }}
          numberOfLines={1}
        >
          {d?.crop ?? "Diagnostic"}
        </T>
        {state ? <StatusPill tone={state.tone} label={state.label} /> : null}
      </View>
      {error ? <Alert>{error}</Alert> : null}
      {!d && !error ? <ActivityIndicator color={colors.forest} /> : null}
      {d ? (
        <>
          <T style={{ color: colors.muted }}>
            <T mono style={{ color: colors.muted }}>
              {d.parcel.agroid ?? "—"}
            </T>{" "}
            · {new Date(d.created_at).toLocaleDateString("fr-FR")}
            {d.plant_part_label ? ` · ${d.plant_part_label}` : ""}
          </T>
          {d.detached ? (
            <Alert tone="info">
              Diagnostic à part : il n&apos;entre pas dans l&apos;historique de
              la parcelle.
            </Alert>
          ) : null}

          {queued ? (
            <Alert tone="info">
              Réponse « {queued} » gardée sur le téléphone : elle partira au
              retour du réseau.
            </Alert>
          ) : null}
          {!queued &&
          check?.status === "mismatch" &&
          (d.status === "to_review" ||
            d.status === "queued" ||
            d.status === "analysing") ? (
            <Card
              style={[
                styles.card,
                { borderColor: colors.gold, borderWidth: 2 },
              ]}
            >
              <T style={{ fontSize: 17, fontWeight: "700" }}>
                Quelle est cette plante ?
              </T>
              <T style={{ lineHeight: 21 }}>
                La photo semble montrer{" "}
                <T style={{ fontWeight: "700" }}>
                  {(check.detected_crop ?? "une autre plante").toLowerCase()}
                </T>
                , mais la parcelle est en{" "}
                <T style={{ fontWeight: "700" }}>
                  {(check.declared_crop ?? "—").toLowerCase()}
                </T>
                .
              </T>
              {check.detected_crop ? (
                <Button
                  label={`La plante est : ${check.detected_crop.toLowerCase()}`}
                  loading={busy === "correct"}
                  disabled={Boolean(busy)}
                  onPress={() =>
                    void answer("correct", check.detected_crop ?? "")
                  }
                />
              ) : null}
              <Button
                label={`La plante est : ${(check.declared_crop ?? "la culture déclarée").toLowerCase()}`}
                variant="secondary"
                loading={busy === "confirm"}
                disabled={Boolean(busy)}
                onPress={() =>
                  void answer("confirm", check.declared_crop ?? "")
                }
              />
              <Button
                label="Une autre plante : diagnostic à part"
                variant="secondary"
                loading={busy === "detach"}
                disabled={Boolean(busy)}
                onPress={() => void answer("detach", "diagnostic à part")}
              />
            </Card>
          ) : null}

          {d.status === "validated" && d.issue ? (
            <Card style={styles.card}>
              <View style={styles.head}>
                <CircleCheck size={22} color={colors.success} />
                <T style={{ fontSize: 18, fontWeight: "700", flex: 1 }}>
                  {d.issue.name_fr}
                </T>
              </View>
              {d.advice ? <T style={styles.advice}>{d.advice}</T> : null}
              {protocol ? (
                <View style={{ gap: 10 }}>
                  <Line
                    label="Urgence"
                    value={[protocol.urgency_label, protocol.intervention_delay]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                  <Line label="Prévention" value={protocol.prevention} />
                  <Line
                    label="Gestes à faire"
                    value={protocol.cultural_control}
                  />
                  <Line
                    label="Option biologique"
                    value={protocol.biological_option}
                  />
                  <Line
                    label="Option chimique"
                    value={protocol.chemical_option}
                  />
                  <Line label="Sécurité" value={protocol.safety_note} />
                </View>
              ) : null}
              {d.products.length ? (
                <View style={{ gap: 8 }}>
                  <View style={styles.head}>
                    <ShieldAlert size={18} color={colors.warning} />
                    <T style={{ fontWeight: "700" }}>Produits homologués</T>
                  </View>
                  {d.products.map((p) => (
                    <View key={p.id} style={styles.product}>
                      <T style={{ fontWeight: "700" }}>{p.name}</T>
                      <T style={{ color: colors.muted }}>
                        {p.active_ingredients}
                      </T>
                      <T>Dose : {p.dose}</T>
                      {p.pre_harvest_days !== null ? (
                        <T>Ne pas récolter avant {p.pre_harvest_days} jours.</T>
                      ) : null}
                      {p.safety_note ? (
                        <T style={{ color: colors.muted }}>{p.safety_note}</T>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
              <T style={{ color: colors.muted, fontSize: 13 }}>
                Validé par l&apos;équipe agronomique PEST AI.
              </T>
            </Card>
          ) : d.status === "rejected" ? (
            <Card style={styles.card}>
              <T style={{ fontWeight: "700" }}>Pas de diagnostic possible</T>
              <T style={{ lineHeight: 21 }}>{d.advice}</T>
            </Card>
          ) : d.provisional ? (
            <Card style={styles.card}>
              <View style={styles.head}>
                <Sprout size={20} color={colors.forest} />
                <T style={{ fontSize: 17, fontWeight: "700", flex: 1 }}>
                  {d.provisional.issue} probable
                </T>
              </View>
              <T
                style={{
                  color: colors.warning,
                  fontSize: 13,
                  fontWeight: "700",
                }}
              >
                Premiers gestes proposés par l&apos;IA, sans produit
              </T>
              <T style={styles.advice}>{d.provisional.advice}</T>
              <T
                style={{
                  color: colors.warning,
                  fontSize: 13.5,
                  fontWeight: "700",
                }}
              >
                En attente de la validation de l&apos;agronome. Il confirme et,
                si besoin, précise le traitement.
              </T>
            </Card>
          ) : check?.status !== "mismatch" ? (
            <Card
              style={[
                styles.card,
                { flexDirection: "row", alignItems: "center", gap: 12 },
              ]}
            >
              <Hourglass size={22} color={colors.muted} />
              <T style={{ flex: 1, lineHeight: 21 }}>
                {d.waiting_label || "En cours d'examen par un agronome."}
              </T>
            </Card>
          ) : null}
          {help &&
          (d.status === "queued" ||
            d.status === "analysing" ||
            d.status === "to_review") &&
          !d.provisional ? (
            <FieldHelp items={help} asked />
          ) : null}
          <Button
            label="Actualiser"
            variant="secondary"
            onPress={() => void load()}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

function Line({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <T style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>
        {label}
      </T>
      <T style={{ lineHeight: 21 }}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  card: { gap: 12, padding: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  advice: {
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.brand50,
    color: colors.forest,
    fontWeight: "700",
    lineHeight: 21,
  },
  product: {
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 2,
  },
});
