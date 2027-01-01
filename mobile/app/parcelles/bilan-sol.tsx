import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle, Check, ChevronLeft, Gauge, Info, MessageSquare, ShieldCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton } from "@/components/agent-ui";
import { CROP_ICONS } from "@/components/enrolment/pilot-crops-step";
import { T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { SUITABILITY, type SoilAssessment } from "@/lib/crop-intents";
import { loadFieldParcel } from "@/lib/field-data";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { useSession } from "@/lib/session";
import { formatSoilValue } from "@/lib/soil";
import { dayBadge, gauge, prepSteps, stateTone } from "@/lib/soil-view";
import { colors, shadow } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

const TONE = {
  success: { fg: colors.success, bg: colors.brand50, dot: colors.leaf },
  warning: { fg: colors.warning, bg: colors.warningBg, dot: colors.gold },
  danger: { fg: colors.danger, bg: colors.dangerBg, dot: colors.danger },
  neutral: { fg: colors.muted, bg: colors.subtle, dot: colors.lineStrong },
} as const;

/**
 * Bilan de sol complet de la parcelle (lot 19F, maquette « Bilan de sol ») : avis par culture
 * prévue, jauges des mesures, constats, corrections avant le semis avec doses pour la parcelle,
 * consigne de l'agronome. Copie gardée sur le téléphone pour la lecture sans réseau.
 */
export default function SoilReportScreen() {
  const { id, nom } = useLocalSearchParams<{ id: string; nom?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<SoilAssessment | null>(null);
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState(nom ?? "");
  const [crop, setCrop] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || !id) return;
    cachedGet<SoilAssessment>(api, `/api/v1/parcels/${id}/soil-assessment/`, { workspace })
      .then((r) => {
        setData(r.data);
        setOffline(r.offline);
        setCrop((c) => c ?? r.data.crops[0]?.crop.code ?? null);
      })
      .catch((e) => (e instanceof SessionExpiredError ? expire() : setFailed(true)));
    if (!nom)
      loadFieldParcel(api, workspace, id)
        .then((p) => setName(p.local_name || p.agroid || ""))
        .catch(() => undefined);
  }, [workspace, id, nom, expire]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const area = data?.area_ha ? Number(data.area_ha).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : "";
  const verdict = data?.crops.find((c) => c.crop.code === crop) ?? data?.crops[0];
  const steps = data ? prepSteps(data, verdict?.crop.code) : [];
  const rel = data?.reliability;
  const relDot = rel?.level === "good" ? "#7FD18A" : rel?.level === "medium" ? colors.gold : "#F28B82";
  const reviewed = data?.review?.current;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
        <StatusLight />
        <View style={[formColumn, { gap: 12 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => router.back()} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={styles.title} accessibilityRole="header">
                Bilan de sol
              </T>
              <T style={styles.sub} numberOfLines={1}>
                {[name || "Parcelle", area ? `${area} ha` : ""].filter(Boolean).join(" · ")}
              </T>
            </View>
            <RoundButton Icon={Gauge} label="Nouvelle mesure" gold onPress={() => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", nom: name } })} />
          </View>
          {data && data.status !== "no_measure" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {rel ? (
                <View style={styles.chipDark}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: relDot }} />
                  <T style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>
                    Fiabilité {rel.label.toLowerCase()} · {data.points} point{data.points > 1 ? "s" : ""}
                  </T>
                </View>
              ) : null}
              <View style={[styles.chipDark, reviewed && { backgroundColor: colors.brand50 }]}>
                {reviewed ? <ShieldCheck size={15} color={colors.success} strokeWidth={2.2} /> : null}
                <T style={{ color: reviewed ? colors.success : "#fff", fontSize: 13, fontWeight: "700" }}>
                  {reviewed ? data.review?.decision_label : data.review ? "Revue à refaire (données changées)" : "En attente de l'agronome"}
                </T>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={[formColumn, { padding: 20, paddingBottom: insets.bottom + 28, gap: 10 }]}>
        {!data ? (
          failed ? (
            <T style={{ color: colors.muted, fontWeight: "700" }}>Bilan disponible avec le réseau.</T>
          ) : (
            <ActivityIndicator color={colors.forest} />
          )
        ) : data.status === "no_measure" ? (
          <View style={{ gap: 12 }}>
            <T style={{ fontWeight: "700", color: colors.muted }}>Pas encore de mesure du sol : mesurez 3 à 5 points, en sol humide.</T>
            <Pressable onPress={() => router.push({ pathname: "/parcelles/mesure-sol", params: { id: id ?? "", nom: name } })} accessibilityRole="button" style={styles.cta}>
              <Gauge size={22} color="#fff" />
              <T style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>Mesurer le sol</T>
            </Pressable>
          </View>
        ) : (
          <>
            {offline ? <T style={{ color: colors.muted, fontSize: 12, fontWeight: "700" }}>Copie gardée sur le téléphone.</T> : null}

            {data.crops.length ? (
              <>
                <T style={styles.section}>Pour les cultures prévues</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {data.crops.map((c) => {
                    const s = SUITABILITY[c.suitability] ?? SUITABILITY.unknown!;
                    const tone = TONE[s.tone];
                    const on = verdict?.intent_id === c.intent_id;
                    const Icon = CROP_ICONS[c.crop.code] ?? Info;
                    return (
                      <Pressable
                        key={c.intent_id}
                        onPress={() => setCrop(c.crop.code)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        style={[styles.cropCard, { borderColor: on ? colors.gold : "transparent" }]}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Icon size={26} color={colors.forest} strokeWidth={1.9} />
                          <T style={{ fontSize: 17, fontWeight: "700" }}>{c.crop.name}</T>
                        </View>
                        <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                          {c.suitability === "suitable" ? <Check size={14} color={tone.fg} strokeWidth={2.6} /> : <AlertTriangle size={14} color={tone.fg} strokeWidth={2.4} />}
                          <T style={{ color: tone.fg, fontSize: 12, fontWeight: "700" }}>{s.label}</T>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                {verdict?.reasons.length ? (
                  <View style={[styles.reason, { backgroundColor: TONE[(SUITABILITY[verdict.suitability] ?? SUITABILITY.unknown!).tone].bg }]}>
                    {verdict.reasons.map((r) => (
                      <T key={r} style={{ color: TONE[(SUITABILITY[verdict.suitability] ?? SUITABILITY.unknown!).tone].fg, fontSize: 14, fontWeight: "700", lineHeight: 20 }}>
                        {r}
                      </T>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}

            <T style={styles.section}>Mesures</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {data.parameters.map((p) => {
                const tone = TONE[stateTone(p.state)];
                const g = gauge(p);
                return (
                  <View key={p.code} style={styles.gauge}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <T style={{ fontSize: 13, fontWeight: "700", color: colors.muted }} numberOfLines={1}>
                        {p.label}
                      </T>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone.dot }} accessibilityLabel={p.state_label} />
                    </View>
                    <T style={{ fontSize: 22, fontWeight: "700", marginVertical: 4 }}>{formatSoilValue(p.value, "")}<T style={{ fontSize: 12, color: colors.muted }}>{p.unit ? ` ${p.unit}` : ""}</T></T>
                    {g ? (
                      <View style={styles.track} accessibilityLabel={`${p.label} : ${p.state_label}`}>
                        <View style={[styles.ideal, { left: `${g.band[0] * 100}%`, width: `${(g.band[1] - g.band[0]) * 100}%` }]} />
                        <View style={[styles.marker, { left: `${g.pos * 100}%`, backgroundColor: tone.dot }]} />
                      </View>
                    ) : (
                      <T style={{ fontSize: 11, fontWeight: "700", color: tone.fg }}>{p.state_label}</T>
                    )}
                  </View>
                );
              })}
            </View>

            {data.findings.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                {data.findings.map((f) => {
                  const tone = TONE[f.severity === "critical" ? "danger" : f.severity === "warning" ? "warning" : "success"];
                  return (
                    <View key={f.code} style={[styles.finding, { backgroundColor: tone.bg }]}>
                      {f.severity === "info" ? <Info size={15} color={tone.fg} strokeWidth={2.2} /> : <AlertTriangle size={15} color={tone.fg} strokeWidth={2.2} />}
                      <T style={{ color: tone.fg, fontSize: 13, fontWeight: "700" }}>{f.title}</T>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <T style={styles.section}>{`Avant de semer${area ? ` · pour ${area} ha` : ""}`}</T>
            {steps.length ? (
              steps.map((s, i) => (
                <View key={s.code} style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ alignItems: "center" }}>
                    <View style={[styles.dayPill, i === 0 && { backgroundColor: colors.forest }]}>
                      <T style={{ fontSize: 13, fontWeight: "700", color: i === 0 ? "#fff" : colors.forest }}>{dayBadge(s.days_before_sowing)}</T>
                    </View>
                    {i < steps.length - 1 ? <View style={styles.rail} /> : null}
                  </View>
                  <View style={styles.stepCard}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <T style={{ flex: 1, fontSize: 16, fontWeight: "700" }}>{s.title}</T>
                      {s.dose ? (
                        <T style={{ fontSize: 15, fontWeight: "700", color: s.dose.validated ? colors.forest : colors.warning }}>
                          {s.dose.validated ? (s.dose.for_parcel ?? s.dose.per_hectare) : "Dose à confirmer"}
                        </T>
                      ) : null}
                    </View>
                    <T style={{ marginTop: 3, fontSize: 13, fontWeight: "700", color: colors.muted }}>
                      {[s.dose ? `${s.dose.product} · ${s.dose.per_hectare}` : "", s.detail].filter(Boolean).join(" · ")}
                    </T>
                    {s.dose?.instructions ? <T style={{ marginTop: 2, fontSize: 12, color: colors.muted }}>{s.dose.instructions}</T> : null}
                  </View>
                </View>
              ))
            ) : (
              <T style={{ color: colors.success, fontWeight: "700" }}>Aucune correction nécessaire avant le semis.</T>
            )}

            {data.review?.note ? (
              <View style={styles.note}>
                <MessageSquare size={22} color={colors.gold} strokeWidth={2} />
                <View style={{ flex: 1 }}>
                  <T style={{ color: "#fff", fontSize: 14, fontWeight: "700", lineHeight: 20 }}>« {data.review.note} »</T>
                  <T style={{ color: "#A7B7C4", fontSize: 12, fontWeight: "700", marginTop: 4 }}>
                    Consigne de l&apos;agronome
                    {data.review.reviewed_at ? ` · ${new Date(data.review.reviewed_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : ""}
                  </T>
                </View>
              </View>
            ) : null}
            {data.pending_validation ? <T style={{ color: colors.muted, fontSize: 12, fontWeight: "700" }}>Seuils en attente de validation par l&apos;agronome.</T> : null}
            <T style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>{data.disclaimer}</T>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingHorizontal: 20, paddingBottom: 16 },
  title: { color: "#fff", fontSize: 22, fontWeight: "700" },
  sub: { color: colors.onForestMuted, fontSize: 13, fontWeight: "700", marginTop: 2 },
  chipDark: { height: 30, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)", flexDirection: "row", alignItems: "center", gap: 6 },
  section: { fontSize: 16, fontWeight: "700", marginTop: 10 },
  cropCard: { flexGrow: 1, flexBasis: "45%", borderRadius: 22, borderWidth: 3, backgroundColor: colors.canvas, padding: 12, gap: 8, ...shadow.card },
  pill: { alignSelf: "flex-start", minHeight: 28, paddingHorizontal: 10, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 5 },
  reason: { borderRadius: 20, padding: 14, gap: 4 },
  gauge: { width: "48.5%", borderRadius: 20, backgroundColor: colors.canvas, padding: 12, paddingBottom: 14, ...shadow.card },
  track: { height: 8, borderRadius: 999, backgroundColor: "#EDF1EE", marginTop: 2 },
  ideal: { position: "absolute", top: 0, bottom: 0, borderRadius: 999, backgroundColor: "#CFE8D2" },
  marker: { position: "absolute", top: -4, width: 14, height: 16, marginLeft: -7, borderRadius: 6, borderWidth: 2, borderColor: "#fff" },
  finding: { minHeight: 32, paddingHorizontal: 12, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 6 },
  dayPill: { width: 56, height: 30, borderRadius: 999, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  rail: { flex: 1, width: 3, backgroundColor: "#D5E2DB", marginVertical: 4 },
  stepCard: { flex: 1, minWidth: 0, borderRadius: 20, backgroundColor: colors.canvas, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10, ...shadow.card },
  note: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderRadius: 20, backgroundColor: colors.night, padding: 14, marginTop: 6 },
  cta: { height: 60, borderRadius: 20, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
