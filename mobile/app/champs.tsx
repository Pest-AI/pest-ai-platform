import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Check, ChevronLeft, ChevronRight, List, ListChecks, Sprout, Wheat } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { Pill, RoundButton, bandTitleStyle } from "@/components/agent-ui";
import { CropArt, type CropArtKind, FieldArt, type FieldArtKind, ShortcutArt } from "@/components/home-art";
import { ParcelView } from "@/components/parcel-view";
import { CardHead, SheetButton, SheetCard } from "@/components/sheet-ui";
import { T } from "@/components/ui";
import { SEASONS } from "@/lib/agriculture";
import { photoFor } from "@/lib/crop-photos";
import { formatTonnes, type Pack, todayIso } from "@/lib/itinerary";
import { loadMyFields } from "@/lib/itinerary-data";
import { formColumn } from "@/lib/layout";
import { cycleTab, ringProgress, shortDay, shortStage, stageTrack, weekTasks } from "@/lib/producer-fields";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow, radius } from "@/theme";

/**
 * Mes champs (lot 20B, maquette « Mes champs ») : une culture en cours par onglet, son âge en
 * jours sur un anneau, la saison, la récolte attendue, les stades, la production prévue et ce
 * qu'il faut surveiller. Lisible sans réseau (paquet des itinéraires gardé sur le téléphone).
 */
export default function MyFieldsScreen() {
  const { status, workspace } = useSession();
  const { cycle: wanted } = useLocalSearchParams<{ cycle?: string }>();
  const { snapshot } = useSpaceData();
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
          setCurrent((c) => c ?? (wanted && r.pack?.cycles.some((x) => x.id === wanted) ? wanted : null) ?? r.pack?.cycles[0]?.id ?? null);
        })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, [workspace, wanted]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const cycles = pack?.cycles ?? [];
  const c = cycles.find((x) => x.id === current) ?? cycles[0];
  const track = c ? stageTrack(c) : [];
  const progress = c ? ringProgress(c) : 0;
  const art = c && CROP_ART.has(c.crop_code) ? (c.crop_code as CropArtKind) : null;
  const next = c && pack ? (weekTasks(pack, [], todayIso()).week.find((t) => !t.done && t.view.cycle.id === c.id) ?? null) : null;
  const parcel = c ? snapshot?.parcels.find((p) => p.id === c.parcel.id) : undefined;
  const R = 52;
  const L = 2 * Math.PI * R;
  const watch = c?.delays[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={[formColumn, { gap: 16 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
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
                      {CROP_ART.has(x.crop_code) ? <CropArt kind={x.crop_code as CropArtKind} size={24} /> : null}
                      <T style={{ fontSize: 15, fontWeight: "600", color: on ? colors.forest : "#fff" }} numberOfLines={1}>
                        {cycleTab(x)}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <RoundButton Icon={List} label="Tous mes champs" onPress={() => router.push("/parcelles")} />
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
                      <T style={{ color: "#fff", fontSize: 34, fontWeight: "600", lineHeight: 38 }}>{c.day}</T>
                      <T style={{ color: colors.onForestMuted, fontSize: 13 }}>jours</T>
                    </>
                  ) : art ? (
                    <CropArt kind={art} size={56} />
                  ) : (
                    <Sprout size={40} color={colors.gold} strokeWidth={1.8} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                  {c.season ? (
                    <View style={styles.season}>
                      <T style={{ color: colors.night, fontSize: 12, fontWeight: "600" }}>{SEASONS[c.season] ?? c.season}</T>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {art && c.day != null && c.day >= 0 ? (
                      <View style={styles.cropBadge}>
                        <CropArt kind={art} size={30} />
                      </View>
                    ) : null}
                    <T style={{ color: "#fff", fontSize: 28, fontWeight: "600", flexShrink: 1 }} numberOfLines={1}>
                      {c.crop}
                    </T>
                  </View>
                  <T style={{ color: colors.onForestMuted, fontSize: 14 }} numberOfLines={2}>
                    {c.day != null && c.day < 0 ? `Semis le ${shortDay(c.sowing)}` : c.stage || c.parcel.local_name}
                  </T>
                  {c.harvest_from ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Wheat size={15} color={colors.gold} />
                      <T style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>récolte vers le {shortDay(c.harvest_from)}</T>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={{ paddingVertical: 24, gap: 8 }}>
                <T style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>Pas de culture en cours</T>
                <T style={{ color: colors.onForestMuted }}>Votre agent ajoute vos cultures. Vos champs restent visibles dans la liste.</T>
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

            <SheetCard>
              <CardHead art="route" title="Prochaine étape" hint={next ? null : "Rien à faire pour le moment"} />
              {next ? (
                <View style={styles.next}>
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <T style={{ fontSize: 18, fontWeight: "600" }} numberOfLines={2}>
                      {next.step.title}
                    </T>
                    <Pill label={next.when} tone={next.step.state === "late" ? "danger" : next.step.state === "now" ? "warning" : "neutral"} />
                  </View>
                </View>
              ) : null}
              <SheetButton label="Mes travaux" tone="primary" icon={<ListChecks size={20} color="#fff" />} onPress={() => router.push({ pathname: "/travaux", params: { cycle: c.id } })} />
            </SheetCard>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Stat
                art={<ShortcutArt kind="weigh" size={38} />}
                big={c.harvest.expected_kg ? formatTonnes(c.harvest.expected_kg) : "—"}
                sub={c.harvest.harvested_kg ? `dont ${formatTonnes(c.harvest.harvested_kg)} récoltés` : "récolte prévue"}
              />
              <Stat art={<FieldArt kind={(watch ? "weather" : "shield") as FieldArtKind} size={38} />} big={watch ? "À surveiller" : "Tout va bien"} sub={watch ?? "Aucun retard"} warn={Boolean(watch)} small />
            </View>
            <Pressable
              onPress={() => router.push({ pathname: "/parcelles/[id]", params: { id: c.parcel.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Voir le champ ${c.parcel.local_name || c.parcel.agroid}`}
              style={({ pressed }) => [styles.field, pressed && { opacity: 0.9 }]}
            >
              <ParcelView parcel={parcel} fallback={photoFor(`${c.crop} ${c.parcel.local_name}`, 0)} height={150} radius={20} />
              <View style={styles.fieldRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
                    {c.parcel.local_name || "Mon champ"}
                  </T>
                  <T style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
                    {[c.parcel.agroid, c.commune].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <ChevronRight size={20} color={colors.muted} />
              </View>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Stat({ art, big, sub, warn, small }: { art: React.ReactNode; big: string; sub: string; warn?: boolean; small?: boolean }) {
  return (
    <View style={styles.card}>
      <View style={[styles.cardIcon, warn && { backgroundColor: "#FCEFC7" }]}>{art}</View>
      <T style={{ fontSize: small ? 18 : 26, fontWeight: "600", marginTop: 8 }} numberOfLines={1}>
        {big}
      </T>
      <T style={{ fontSize: 13, color: warn ? colors.warning : colors.muted }} numberOfLines={2}>
        {sub}
      </T>
    </View>
  );
}

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 48 },
  tab: { height: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)", flexDirection: "row", alignItems: "center", gap: 6, maxWidth: 190 },
  cropBadge: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#F3F7F4", alignItems: "center", justifyContent: "center" },
  next: { flexDirection: "row", alignItems: "center", gap: 12 },
  field: { borderRadius: 24, backgroundColor: colors.canvas, padding: 8, ...shadow.card },
  fieldRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8, paddingTop: 10, paddingBottom: 4 },
  season: { alignSelf: "flex-start", height: 26, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.gold, justifyContent: "center" },
  track: { flexDirection: "row", backgroundColor: colors.canvas, borderRadius: 26, paddingVertical: 14, paddingHorizontal: 6, ...shadow.card },
  node: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EDF1EE", alignItems: "center", justifyContent: "center" },
  stageName: { fontSize: 10, fontWeight: "600", textAlign: "center", color: colors.ink },
  card: { flex: 1, borderRadius: 24, backgroundColor: colors.canvas, padding: 14, ...shadow.card },
  cardIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  cta: { height: 60, borderRadius: 22, backgroundColor: colors.forest, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
});
