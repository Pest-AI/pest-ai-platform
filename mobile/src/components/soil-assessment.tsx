import { useRouter } from "expo-router";
import { AlertTriangle, CheckCircle2, Info, Sprout } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { STATE_TONE, SUITABILITY, type SoilAssessment, whenLabel } from "@/lib/crop-intents";
import { cachedGet } from "@/lib/offline-cache";
import { formatSoilValue } from "@/lib/soil";
import { colors, radius } from "@/theme";

const TONES = {
  success: { bg: colors.brand50, fg: colors.success },
  warning: { bg: colors.warningBg, fg: colors.warning },
  danger: { bg: colors.dangerBg, fg: colors.danger },
  neutral: { bg: colors.subtle, fg: colors.muted },
} as const;

function Pill({ tone, label }: { tone: keyof typeof TONES; label: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: TONES[tone].bg }]}>
      <T style={{ color: TONES[tone].fg, fontSize: 12, fontWeight: "700" }}>{label}</T>
    </View>
  );
}

/**
 * Bilan de sol avant semis (lot 16) : état des mesures, fiabilité, constats, aptitude de la
 * parcelle pour chaque culture prévue et préparation. Lu sur le serveur, gardé sur le
 * téléphone pour la consultation hors ligne.
 */
export function SoilAssessmentCard({
  parcelId,
  workspace,
  reload = 0,
  canEdit = false,
  onExpired,
}: {
  parcelId: string;
  workspace: string;
  reload?: number;
  canEdit?: boolean;
  onExpired?: () => void;
}) {
  const router = useRouter();
  const [data, setData] = useState<SoilAssessment | null>(null);
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    cachedGet<SoilAssessment>(api, `/api/v1/parcels/${parcelId}/soil-assessment/`, { workspace })
      .then((r) => {
        if (cancelled) return;
        setData(r.data);
        setOffline(r.offline);
        setFailed(false);
      })
      .catch((e) => {
        if (e instanceof SessionExpiredError) onExpired?.();
        else if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [parcelId, workspace, reload, onExpired]);

  const edit = canEdit ? (
    <Pressable
      onPress={() => router.push({ pathname: "/parcelles/cultures", params: { id: parcelId } })}
      accessibilityRole="button"
      style={styles.link}
    >
      <T style={{ color: colors.forest, fontWeight: "700" }}>Cultures prévues : modifier</T>
    </Pressable>
  ) : null;

  if (!data) {
    return (
      <View style={styles.card}>
        <Header />
        <T style={{ color: colors.muted, marginTop: 6 }}>
          {failed ? "Bilan disponible avec le réseau." : "Calcul du bilan…"}
        </T>
        {edit}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Header />
      {offline ? <T style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Copie gardée sur le téléphone.</T> : null}
      {data.review ? (
        <View style={[styles.review, { backgroundColor: data.review.current ? colors.brand50 : colors.warningBg }]}>
          <T style={{ fontWeight: "700", fontSize: 13 }}>
            {data.review.current ? data.review.decision_label : "Revue de l'agronome dépassée (nouvelle mesure ou cultures)"}
          </T>
          {data.review.note ? <T style={{ fontSize: 13, lineHeight: 18 }}>Consigne : {data.review.note}</T> : null}
        </View>
      ) : data.status === "ok" ? (
        <T style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>En attente de la revue de l&apos;agronome.</T>
      ) : null}

      {data.status === "no_measure" ? (
        <T style={{ color: colors.muted, marginTop: 6 }}>
          Pas encore de mesure du sol : mesurez 3 à 5 points, en sol humide, pour obtenir le bilan.
        </T>
      ) : (
        <>
          {data.reliability ? (
            <View style={{ marginTop: 8, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <T style={{ fontWeight: "700" }}>Fiabilité de la mesure</T>
                <Pill
                  tone={data.reliability.level === "good" ? "success" : data.reliability.level === "medium" ? "warning" : "danger"}
                  label={data.reliability.label}
                />
              </View>
              {data.reliability.reasons.map((r) => (
                <T key={r} style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
                  • {r}
                </T>
              ))}
            </View>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {data.parameters.map((p) => {
              const tone = TONES[STATE_TONE[p.state] ?? "neutral"];
              return (
                <View key={p.code} style={[styles.measure, { backgroundColor: tone.bg }]}>
                  <T style={{ fontSize: 12, color: colors.muted }}>{p.label}</T>
                  <T mono style={{ fontSize: 15 }}>
                    {formatSoilValue(p.value, p.unit)}
                  </T>
                  <T style={{ fontSize: 11, color: tone.fg, fontWeight: "700" }}>{p.state_label}</T>
                </View>
              );
            })}
          </View>

          {data.findings.length ? (
            <View style={{ marginTop: 12, gap: 8 }}>
              {data.findings.map((f) => {
                const Icon = f.severity === "critical" ? AlertTriangle : f.severity === "warning" ? AlertTriangle : Info;
                const color = f.severity === "critical" ? colors.danger : f.severity === "warning" ? colors.warning : colors.forest;
                return (
                  <View key={f.code} style={{ flexDirection: "row", gap: 8 }}>
                    <Icon size={16} color={color} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: "700", color }}>{f.title}</T>
                      <T style={{ color: colors.ink, fontSize: 13, lineHeight: 18 }}>{f.explanation}</T>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <CheckCircle2 size={16} color={colors.success} />
              <T style={{ color: colors.success, fontWeight: "700" }}>Aucun problème détecté sur ces mesures.</T>
            </View>
          )}
        </>
      )}

      {data.crops.length ? (
        <View style={{ marginTop: 14, gap: 12 }}>
          {data.crops.map((c) => {
            const s = SUITABILITY[c.suitability] ?? SUITABILITY.unknown!;
            return (
              <View key={c.intent_id} style={styles.crop}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <T style={{ fontWeight: "700", fontSize: 15, flexShrink: 1 }}>
                    {c.crop.name}
                    {c.season_label ? <T style={{ color: colors.muted, fontWeight: "400" }}>{` · ${c.season_label}`}</T> : null}
                  </T>
                  <Pill tone={s.tone} label={s.label} />
                </View>
                {c.reasons.map((r) => (
                  <T key={r} style={{ color: colors.ink, fontSize: 13, lineHeight: 18 }}>
                    {r}
                  </T>
                ))}
                {c.preparation.length ? (
                  <View style={{ marginTop: 6, gap: 6 }}>
                    <T style={{ fontWeight: "700", fontSize: 13 }}>Avant de semer</T>
                    {c.preparation.map((step) => (
                      <View key={step.code} style={{ gap: 1 }}>
                        <T style={{ fontSize: 13.5, fontWeight: "700" }}>{step.title}</T>
                        <T style={{ fontSize: 12, color: colors.forest }}>{whenLabel(step.days_before_sowing, step.due_date)}</T>
                        {step.detail ? <T style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>{step.detail}</T> : null}
                        {step.dose ? (
                          <View style={styles.dose}>
                            <T style={{ fontSize: 13, fontWeight: "700" }}>
                              {step.dose.product} : {step.dose.per_hectare}
                            </T>
                            {step.dose.for_parcel ? <T style={{ fontSize: 13 }}>Soit {step.dose.for_parcel} pour cette parcelle</T> : null}
                            {step.dose.instructions ? <T style={{ fontSize: 12, color: colors.muted }}>{step.dose.instructions}</T> : null}
                            {!step.dose.validated ? <T style={{ fontSize: 12, color: colors.warning }}>Dose en brouillon (staging)</T> : null}
                          </View>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : (
        <T style={{ color: colors.muted, marginTop: 12 }}>Aucune culture prévue : ajoutez-en pour savoir si la parcelle leur convient.</T>
      )}

      {data.pending_validation ? (
        <T style={{ color: colors.muted, fontSize: 12, marginTop: 12 }}>Seuils en attente de validation par l&apos;agronome.</T>
      ) : null}
      <T style={{ color: colors.muted, fontSize: 12, marginTop: 6, lineHeight: 17 }}>{data.disclaimer}</T>
      {edit}
    </View>
  );
}

function Header() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Sprout size={18} color={colors.forest} />
      <T style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>Bilan de sol avant semis</T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.canvas, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.line },
  pill: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999 },
  measure: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.sm, minWidth: "30%" },
  crop: { padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, gap: 4 },
  dose: { marginTop: 4, padding: 8, borderRadius: radius.sm, backgroundColor: colors.canvas, gap: 2 },
  review: { marginTop: 8, padding: 10, borderRadius: radius.md, gap: 2 },
  link: { marginTop: 12, paddingVertical: 10, alignItems: "center", borderRadius: radius.md, borderWidth: 1, borderColor: colors.forest },
});
