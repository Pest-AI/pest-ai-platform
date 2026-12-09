import { Redirect, useFocusEffect, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Check, ChevronLeft, Eye, List, ListChecks, Plus, ShieldCheck, Sprout, Wheat } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { RoundButton } from "@/components/agent-ui";
import { CROP_ICONS } from "@/components/enrolment/pilot-crops-step";
import { T } from "@/components/ui";
import { SEASONS } from "@/lib/agriculture";
import { formatTonnes, type Pack } from "@/lib/itinerary";
import { loadMyFields } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { cycleTab, ringProgress, shortDay, shortStage, stageTrack } from "@/lib/producer-fields";
import { useSession } from "@/lib/session";
import { colors, shadow } from "@/theme";

/**
 * Mes champs (lot 20B, maquette « Mes champs ») : une culture en cours par onglet, son âge en
 * jours sur un anneau, la saison, la récolte attendue, les stades, la production prévue et ce
 * qu'il faut surveiller. Lisible sans réseau (paquet des itinéraires gardé sur le téléphone).
 */
export default function MyFieldsScreen() {
  const { status, workspace } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [pack, setPack] = useState<Pack | null>(null);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      setLoading(true);
      void loadMyFields(workspace)
        .then((r) => {
          setPack(r.pack);
          setCurrent((c) => c ?? r.pack?.cycles[0]?.id ?? null);
        })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, [workspace]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const cycles = pack?.cycles ?? [];
  const c = cycles.find((x) => x.id === current) ?? cycles[0];
  const track = c ? stageTrack(c) : [];
  const progress = c ? ringProgress(c) : 0;
  const Icon = (c && CROP_ICONS[c.crop_code]) || Sprout;
  const R = 52;
  const L = 2 * Math.PI * R;
  const watch = c?.delays[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 14 }]}>
          <View style={[formColumn, { gap: 16 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={{ flex: 1, color: "#fff", fontSize: 22, fontWeight: "700" }} accessibilityRole="header">
                Mes champs
              </T>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
                {cycles.map((x) => {
                  const on = x.id === c?.id;
                  return (
                    <Pressable
                      key={x.id}
                      onPress={() => setCurrent(x.id)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      style={[styles.tab, on && { backgroundColor: "#fff" }]}
                    >
                      <T style={{ fontSize: 15, fontWeight: "700", color: on ? colors.forest : "#fff" }} numberOfLines={1}>
                        {cycleTab(x)}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <RoundButton Icon={List} label="Tous mes champs" onPress={() => router.push("/parcelles")} />
              <RoundButton Icon={Plus} label="Tracer un champ" onPress={() => router.push("/parcelles/nouvelle")} />
            </View>

            {loading && !pack ? (
              <ActivityIndicator color="#fff" style={{ marginVertical: 40 }} />
            ) : c ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
                <View style={{ width: 128, height: 128, alignItems: "center", justifyContent: "center" }}>
                  <Svg width={128} height={128} style={{ position: "absolute" }}>
                    <Circle cx={64} cy={64} r={R} stroke="rgba(255,255,255,0.15)" strokeWidth={12} fill="none" />
                    <Circle
                      cx={64}
                      cy={64}
                      r={R}
                      stroke={colors.gold}
                      strokeWidth={12}
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${L * progress} ${L}`}
                      transform="rotate(-90 64 64)"
                    />
                  </Svg>
                  {c.day != null && c.day >= 0 ? (
                    <>
                      <T style={{ color: "#fff", fontSize: 34, fontWeight: "700", lineHeight: 38 }}>{c.day}</T>
                      <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "700" }}>jours</T>
                    </>
                  ) : (
                    <Icon size={40} color={colors.gold} strokeWidth={1.8} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                  {c.season ? (
                    <View style={styles.season}>
                      <T style={{ color: colors.night, fontSize: 12, fontWeight: "700" }}>{SEASONS[c.season] ?? c.season}</T>
                    </View>
                  ) : null}
                  <T style={{ color: "#fff", fontSize: 28, fontWeight: "700" }} numberOfLines={1}>
                    {c.crop}
                  </T>
                  <T style={{ color: colors.onForestMuted, fontSize: 14, fontWeight: "700" }} numberOfLines={2}>
                    {c.day != null && c.day < 0 ? `Semis le ${shortDay(c.sowing)}` : c.stage || c.parcel.local_name}
                  </T>
                  {c.harvest_from ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Wheat size={15} color={colors.gold} />
                      <T style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>récolte {shortDay(c.harvest_from)}</T>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={{ paddingVertical: 24, gap: 8 }}>
                <T style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>Pas de culture en cours</T>
                <T style={{ color: colors.onForestMuted, fontWeight: "700" }}>Votre agent ajoute vos cultures. Vos champs restent visibles dans la liste.</T>
              </View>
            )}
          </View>
        </View>

        {c ? (
          <View style={[formColumn, { paddingHorizontal: 18, marginTop: -26, gap: 14 }]}>
            {track.length > 1 ? (
              <View style={styles.track} accessibilityLabel={`Stades : ${track.map((s) => `${s.name} ${s.state === "done" ? "fait" : s.state === "now" ? "en cours" : "à venir"}`).join(", ")}`}>
                {track.map((s, i) => (
                  <View key={`${s.name}-${i}`} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                    <View
                      style={[
                        styles.node,
                        s.state === "done" && { backgroundColor: colors.leaf },
                        s.state === "now" && { backgroundColor: colors.gold, borderWidth: 4, borderColor: "#FCEFC7" },
                      ]}
                    >
                      {s.state === "done" ? (
                        <Check size={18} color="#fff" strokeWidth={3} />
                      ) : i === track.length - 1 ? (
                        <Wheat size={16} color={s.state === "now" ? colors.night : "#8A9AA6"} />
                      ) : (
                        <Sprout size={16} color={s.state === "now" ? colors.night : "#8A9AA6"} />
                      )}
                    </View>
                    <T style={[styles.stageName, s.state === "next" && { color: "#8A9AA6" }]} numberOfLines={1}>
                      {shortStage(s.name)}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Card
                Icon={Wheat}
                tone="green"
                big={c.harvest.expected_kg ? formatTonnes(c.harvest.expected_kg) : "—"}
                sub={c.harvest.harvested_kg ? `dont ${formatTonnes(c.harvest.harvested_kg)} récoltés` : "récolte prévue"}
              />
              <Card Icon={watch ? Eye : ShieldCheck} tone={watch ? "gold" : "green"} big={watch ? "À surveiller" : "Tout va bien"} sub={watch ?? "Aucun retard"} small />
            </View>

            <Pressable
              onPress={() => router.push({ pathname: "/travaux", params: { cycle: c.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cta, pressed && { opacity: 0.88 }]}
            >
              <ListChecks size={22} color="#fff" />
              <T style={{ color: "#fff", fontSize: 17, fontWeight: "700" }}>Mes travaux</T>
            </Pressable>
            <Pressable onPress={() => router.push({ pathname: "/parcelles/[id]", params: { id: c.parcel.id } })} accessibilityRole="button" style={{ alignSelf: "center", padding: 10 }}>
              <T style={{ color: colors.forest, fontWeight: "700" }}>Voir le champ « {c.parcel.local_name || c.parcel.agroid} »</T>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Card({ Icon, big, sub, tone, small }: { Icon: LucideIcon; big: string; sub: string; tone: "green" | "gold"; small?: boolean }) {
  return (
    <View style={styles.card}>
      <View style={[styles.cardIcon, tone === "gold" && { backgroundColor: "#FCEFC7" }]}>
        <Icon size={22} color={tone === "gold" ? colors.warning : colors.forest} strokeWidth={2} />
      </View>
      <T style={{ fontSize: small ? 18 : 26, fontWeight: "700", marginTop: 8 }} numberOfLines={1}>
        {big}
      </T>
      <T style={{ fontSize: 13, fontWeight: "700", color: tone === "gold" ? colors.warning : colors.muted }} numberOfLines={2}>
        {sub}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 48 },
  tab: { height: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)", justifyContent: "center", maxWidth: 160 },
  season: { alignSelf: "flex-start", height: 26, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.gold, justifyContent: "center" },
  track: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: 26, paddingVertical: 14, paddingHorizontal: 6, ...shadow.card },
  node: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EDF1EE", alignItems: "center", justifyContent: "center" },
  stageName: { fontSize: 10, fontWeight: "700", textAlign: "center", color: colors.ink },
  card: { flex: 1, borderRadius: 24, backgroundColor: colors.canvas, padding: 14, ...shadow.card },
  cardIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  cta: { height: 60, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
