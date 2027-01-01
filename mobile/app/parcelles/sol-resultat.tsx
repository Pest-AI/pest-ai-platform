import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle, Calendar, Check, Clock, Droplets, Package, ShieldCheck, Sprout } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BandTitle, GreenBand } from "@/components/agent-ui";
import { CROP_ARTS } from "@/components/enrolment/pilot-crops-step";
import { SoilEvolutionCard } from "@/components/soil-evolution-card";
import { T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { SUITABILITY, type SoilAssessment } from "@/lib/crop-intents";
import { loadFieldParcel } from "@/lib/field-data";
import type { Pack } from "@/lib/itinerary";
import { loadPack } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { useSession } from "@/lib/session";
import { type SoilTestRow, idealsOf } from "@/lib/soil-evolution";
import { dayBadge, findingsLine, headline, nextSowing, prepSteps } from "@/lib/soil-view";
import { colors, radius, shadow } from "@/theme";

const PILL = {
  success: { bg: colors.brand50, fg: colors.success },
  warning: { bg: colors.warningBg, fg: colors.warning },
  danger: { bg: colors.dangerBg, fg: colors.danger },
  neutral: { bg: colors.surface, fg: colors.muted },
} as const;

/**
 * Recommandations du sol, juste après la mesure (lot 19F, maquette « Recommandations du sol ») :
 * le résultat en une ligne, l'avis pour chaque culture prévue, les corrections datées avant le
 * semis. Le détail complet est dans « Bilan complet ». Présentation 2027 : en-tête clair, résultat
 * dans la carte verte, cultures illustrées et corrections en cartes blanches.
 */
export default function SoilResultScreen() {
  const { id, nom } = useLocalSearchParams<{ id: string; nom?: string }>();
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<SoilAssessment | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState(nom ?? "");
  const [tests, setTests] = useState<SoilTestRow[]>([]);
  const [pack, setPack] = useState<Pack | null>(null);

  useEffect(() => {
    if (!workspace || !id) return;
    cachedGet<SoilAssessment>(api, `/api/v1/parcels/${id}/soil-assessment/`, { workspace })
      .then((r) => setData(r.data))
      .catch((e) => (e instanceof SessionExpiredError ? expire() : setFailed(true)));
    // Évolution : les relevés de la parcelle et les étapes d'itinéraire cochées entre eux.
    cachedGet<SoilTestRow[]>(api, `/api/v1/parcels/${id}/soil-tests/`, { workspace })
      .then((r) => setTests(r.data))
      .catch(() => undefined);
    loadPack(workspace)
      .then((r) => setPack(r.pack))
      .catch(() => undefined);
    if (!nom)
      loadFieldParcel(api, workspace, id)
        .then((p) => setName(p.local_name || p.agroid || ""))
        .catch(() => undefined);
  }, [workspace, id, nom, expire]);

  if (status !== "signedIn") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const area = data?.area_ha ? `${Number(data.area_ha).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ha` : "";
  const head = data ? headline(data) : null;
  const steps = data ? prepSteps(data) : [];
  const sowing = data ? nextSowing(data) : null;
  const reviewed = Boolean(data?.review?.current);
  const toSheet = () => router.replace({ pathname: "/parcelles/[id]", params: { id: id ?? "" } });

  const place = [name || "Parcelle", area].filter(Boolean).join(" · ");
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <GreenBand>
          <BandTitle title="Recommandations du sol" subtitle={place} onBack={() => (router.canGoBack() ? router.back() : toSheet())} />
          {!data ? (
            failed ? (
              <T style={{ color: "#fff", fontSize: 15 }}>Recommandations disponibles avec le réseau.</T>
            ) : (
              <ActivityIndicator color="#fff" />
            )
          ) : (
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <View style={styles.headIcon}>
                  <Sprout size={30} color={colors.night} strokeWidth={2} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={styles.title} accessibilityRole="header">
                    {head?.title}
                  </T>
                  {findingsLine(data) ? <T style={styles.sub}>{findingsLine(data)}</T> : null}
                </View>
              </View>
              {data.status !== "no_measure" ? (
                <View style={[styles.review, reviewed ? { backgroundColor: "rgba(255,255,255,0.14)" } : { backgroundColor: colors.gold }]}>
                  {reviewed ? <ShieldCheck size={16} color="#fff" strokeWidth={2.2} /> : <Clock size={16} color={colors.night} strokeWidth={2.2} />}
                  <T style={{ flex: 1, fontSize: 13, fontWeight: "500", color: reviewed ? "#fff" : colors.night }}>
                    {reviewed ? "Vérifié par l'agronome" : "En attente de l'agronome · le producteur le reçoit après sa validation"}
                  </T>
                </View>
              ) : null}
            </View>
          )}
        </GreenBand>

        {data ? (
          <View style={[formColumn, { paddingHorizontal: 18, paddingTop: 18, gap: 10 }]}>
            <T style={styles.section}>Cultures prévues</T>
            {data.crops.length ? (
              data.crops.map((c) => {
                const s = SUITABILITY[c.suitability] ?? SUITABILITY.unknown!;
                const pill = PILL[s.tone];
                const Art = CROP_ARTS[c.crop.code];
                const ok = c.suitability === "suitable";
                return (
                  <View key={c.intent_id} style={styles.card}>
                    <View style={styles.cropArt}>{Art ? <Art size={40} /> : <Sprout size={26} color={colors.forest} strokeWidth={2} />}</View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <T style={styles.cardTitle}>{c.crop.name}</T>
                      {c.reasons[0] ? (
                        <T style={styles.cardSub} numberOfLines={2}>
                          {c.reasons[0]}
                        </T>
                      ) : null}
                    </View>
                    <View style={[styles.pill, { backgroundColor: pill.bg }]}>
                      {ok ? <Check size={14} color={pill.fg} strokeWidth={2.6} /> : <AlertTriangle size={14} color={pill.fg} strokeWidth={2.2} />}
                      <T style={{ color: pill.fg, fontSize: 12, fontWeight: "500" }}>{s.label.replace("Adaptée sous conditions", "Sous conditions")}</T>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.card}>
                <T style={[styles.cardSub, { flex: 1 }]}>Aucune culture prévue : ajoutez-en pour savoir si la parcelle leur convient.</T>
              </View>
            )}
          </View>
        ) : null}

        {data && data.status !== "no_measure" ? (
          <View style={[formColumn, { paddingHorizontal: 18, paddingTop: 20, gap: 10 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Calendar size={20} color={colors.forest} strokeWidth={2} />
              <T style={styles.section}>{sowing ? `Avant le semis du ${sowing}` : "Avant de semer"}</T>
            </View>
            {steps.length ? (
              steps.map((s) => {
                const Icon = s.code.includes("leach") || s.code.includes("lessiv") ? Droplets : s.dose ? Package : Sprout;
                const due = s.due_date ? new Date(`${s.due_date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
                const qty = s.dose ? (s.dose.for_parcel ? `${s.dose.for_parcel} pour la parcelle` : `${s.dose.per_hectare} par hectare`) : s.detail;
                return (
                  <View key={s.code} style={styles.card}>
                    <View style={styles.day}>
                      <Icon size={18} color={colors.warning} strokeWidth={2.2} />
                      <T style={{ color: colors.warning, fontSize: 11, fontWeight: "600" }}>{dayBadge(s.days_before_sowing)}</T>
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <T style={styles.cardTitle}>{s.title}</T>
                      {qty ? (
                        <T style={styles.cardSub} numberOfLines={2}>
                          {qty}
                        </T>
                      ) : null}
                      {s.dose && !s.dose.validated ? <T style={{ fontSize: 12, fontWeight: "500", color: colors.warning }}>Dose à confirmer par l&apos;agronome</T> : null}
                    </View>
                    {due ? (
                      <View style={styles.date}>
                        <T style={{ fontSize: 13, fontWeight: "500", color: colors.forest }}>{due}</T>
                      </View>
                    ) : null}
                  </View>
                );
              })
            ) : (
              <View style={styles.card}>
                <View style={[styles.day, { backgroundColor: colors.brand50 }]}>
                  <Check size={22} color={colors.success} strokeWidth={2.4} />
                </View>
                <T style={[styles.cardTitle, { flex: 1, color: colors.success }]}>Aucune correction nécessaire avant le semis.</T>
              </View>
            )}
          </View>
        ) : null}
        {tests.length ? (
          <View style={[formColumn, { paddingHorizontal: 18, paddingTop: 20 }]}>
            <SoilEvolutionCard tests={tests} pack={pack} parcelId={id ?? ""} ideals={idealsOf(data?.parameters)} />
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={[formColumn, { flexDirection: "row", gap: 10 }]}>
          <Pressable
            onPress={() => router.push({ pathname: "/parcelles/bilan-sol", params: { id: id ?? "", nom: name } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, { backgroundColor: colors.brand50 }, pressed && { opacity: 0.85 }]}
          >
            <T style={{ color: colors.forest, fontSize: 16, fontWeight: "600" }}>Bilan complet</T>
          </Pressable>
          <Pressable onPress={toSheet} accessibilityRole="button" style={({ pressed }) => [styles.btn, { backgroundColor: colors.forest }, pressed && { opacity: 0.85 }]}>
            <Check size={22} color="#fff" strokeWidth={2.4} />
            <T style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}>Terminé</T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: "#fff", fontSize: 21, lineHeight: 26, fontWeight: "600" },
  sub: { color: colors.onForestMuted, fontSize: 14, marginTop: 3 },
  headIcon: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  review: { minHeight: 40, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  section: { fontSize: 18, fontWeight: "500", color: colors.night },
  card: { minHeight: 70, borderRadius: radius.lg, backgroundColor: colors.canvas, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, ...shadow.card },
  cardTitle: { fontSize: 16, fontWeight: "500", color: colors.night },
  cardSub: { fontSize: 13, color: colors.muted },
  cropArt: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  pill: { height: 28, paddingHorizontal: 10, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 5 },
  day: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.warningBg, alignItems: "center", justifyContent: "center" },
  date: { height: 30, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.brand50, justifyContent: "center" },
  footer: { backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 10 },
  btn: { flex: 1, height: 60, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
