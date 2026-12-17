import { useFocusEffect, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import {
  Bell,
  Camera,
  Cloud,
  CloudLightning,
  CloudRain,
  Droplets,
  Hand,
  LifeBuoy,
  ListChecks,
  Pause,
  Play,
  QrCode,
  Sprout,
  Sun,
  Volume2,
  Wheat,
  Wind,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PushCard } from "@/components/push-card";
import { SyncStrip } from "@/components/sync-strip";
import { T } from "@/components/ui";
import { type ByKind, loadBadges } from "@/lib/badges";
import { api } from "@/lib/client";
import { type Eligibility, anyAllowed } from "@/lib/eligibility";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { myWeather } from "@/lib/weather-position";
import { initials } from "@/lib/pin";
import { LANG_SHORT, type ProducerLang, producerLang, setProducerLang } from "@/lib/producer-lang";
import { kmh, notedToday, orderAdvice, pct, seasonNow, sky } from "@/lib/producer-home";
import { UI } from "@/lib/producer";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow } from "@/theme";

type MyWeather = components["schemas"]["MyWeather"];
type AdviceList = components["schemas"]["AdviceList"];

const SKY: Record<ReturnType<typeof sky>, LucideIcon> = { sun: Sun, cloud: Cloud, rain: CloudRain, storm: CloudLightning };

/**
 * Accueil du producteur (lot 20A, maquette « Accueil producteur ») : bonjour, saison, météo du
 * lieu de ses champs, conseil du jour à écouter, six grandes tuiles. Peu de texte, tout se lit
 * sans réseau dans la dernière version gardée.
 */
export function ProducerHome() {
  const { me, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { syncing, sync } = useSpaceData();
  const [weather, setWeather] = useState<MyWeather | null>(null);
  const [advice, setAdvice] = useState<AdviceList | null>(null);
  const [elig, setElig] = useState<Eligibility | null>(null);
  const [badges, setBadges] = useState<ByKind | null>(null);
  const [lang, setLang] = useState<ProducerLang>("fr");
  const [noted, setNoted] = useState<string[]>([]);
  const [playing, setPlaying] = useState<"idle" | "loading" | "playing">("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  const canPlay = Platform.OS === "web" && typeof globalThis.Audio === "function";

  const load = useCallback(
    (language: ProducerLang) => {
      if (!workspace) return;
      void myWeather(api, workspace)
        .then((r) => setWeather(r.data))
        .catch(() => undefined);
      void cachedGet<AdviceList>(api, "/api/v1/me/advice/", { workspace, query: { lang: language } })
        .then((r) => setAdvice(r.data))
        .catch(() => undefined);
      void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", { workspace })
        .then((r) => setElig(r.data))
        .catch(() => undefined);
      void loadBadges(api).then(setBadges);
    },
    [workspace],
  );

  useFocusEffect(
    useCallback(() => {
      void notedToday().then(setNoted);
      void producerLang(me?.preferred_language).then((l) => {
        setLang(l);
        load(l);
      });
    }, [load, me?.preferred_language]),
  );
  useEffect(() => () => audio.current?.pause(), []);

  const place = weather?.places[0];
  const now = place?.current;
  const SkyIcon = SKY[sky(now?.weather_code)];
  const tip = advice ? (orderAdvice(advice.items, noted).find((i) => !noted.includes(i.id)) ?? null) : null;
  const alertCount = (weather?.alerts.length ?? 0) + (advice?.items.filter((i) => i.kind === "delay").length ?? 0);
  const unread = badges ? Object.values(badges.unread).reduce((a, b) => a + b, 0) : 0;
  const first = me?.first_name ?? "";

  const toggleLang = () => {
    const next: ProducerLang = lang === "wo" ? "fr" : "wo";
    setLang(next);
    void setProducerLang(api, next);
    load(next);
  };

  const listen = async () => {
    if (!tip || !advice?.voice_available || !canPlay) return router.push("/conseils");
    if (playing === "playing") {
      audio.current?.pause();
      return setPlaying("idle");
    }
    setPlaying("loading");
    try {
      const blob = await api.request<Blob>("/api/v1/me/advice/audio/", { method: "POST", body: { id: tip.id, lang }, workspace: workspace ?? undefined, as: "blob" });
      const player = new globalThis.Audio(URL.createObjectURL(blob));
      player.onended = () => setPlaying("idle");
      audio.current = player;
      await player.play();
      setPlaying("playing");
    } catch (e) {
      setPlaying("idle");
      if ((e as { name?: string })?.name === "SessionExpiredError") expire();
      else router.push("/conseils");
    }
  };

  const tiles: { label: string; Icon: LucideIcon; onPress: () => void; gold?: boolean; dot?: boolean }[] = [
    {
      label: "Maladie",
      Icon: Camera,
      gold: true,
      onPress: () => router.push(elig && !anyAllowed(elig) ? "/diagnostic" : "/maladie"),
      dot: Boolean(badges?.unread.diagnostic_answered),
    },
    { label: "Champs", Icon: Sprout, onPress: () => router.push("/champs") },
    { label: "AgroID", Icon: QrCode, onPress: () => router.push("/ma-carte") },
    { label: "Aide", Icon: LifeBuoy, onPress: () => router.push("/aide"), dot: Boolean(badges?.unread.help_reply) },
    // Lot 20G : seul l'agent enregistre les champs ; « Tracer » laisse la place à Mes travaux.
    { label: "Travaux", Icon: ListChecks, onPress: () => router.push("/travaux") },
    { label: "Récolte", Icon: Wheat, onPress: () => router.push("/recolte") },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <View style={[styles.band, { paddingTop: insets.top + 16 }]}>
        <View style={[formColumn, { gap: 18 }]}>
          <View style={styles.top}>
            <Pressable onPress={() => router.push("/profil")} accessibilityRole="button" accessibilityLabel="Mon profil" style={styles.avatar}>
              <T style={{ color: colors.night, fontSize: 16, fontWeight: "700" }}>{initials(first, me?.last_name ?? "")}</T>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={{ color: "#fff", fontSize: 22, fontWeight: "700" }} numberOfLines={1}>
                {first || "Bonjour"}
              </T>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold }} />
                <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "700" }}>{seasonNow(new Date())}</T>
              </View>
            </View>
            <Pressable onPress={() => router.push("/alertes")} accessibilityRole="button" accessibilityLabel={unread || alertCount ? `Alertes, ${unread + alertCount} à voir` : "Alertes"} style={styles.round}>
              <Bell size={22} color="#fff" strokeWidth={2} />
              {unread || alertCount ? <View style={styles.dot} /> : null}
            </Pressable>
            <Pressable onPress={toggleLang} accessibilityRole="button" accessibilityLabel={`Langue : ${lang === "wo" ? "wolof" : "français"}. Changer`} style={styles.round}>
              <T style={{ color: "#fff", fontWeight: "700" }}>{LANG_SHORT[lang]}</T>
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1, gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <SkyIcon size={44} color={colors.gold} strokeWidth={2} />
                {now?.temperature_c != null ? (
                  <T style={{ color: "#fff", fontSize: 52, fontWeight: "700", lineHeight: 58 }} accessibilityLabel={`${Math.round(now.temperature_c)} degrés, ${now.label}`}>
                    {`${Math.round(now.temperature_c)}°`}
                  </T>
                ) : (
                  <T style={{ color: colors.onForestMuted, fontSize: 15, fontWeight: "700", flexShrink: 1 }}>
                    {/* Lot 20H : service météo non branché sur ce serveur, ou pas encore de réseau. */}
                    {weather && !weather.realtime_enabled ? "Météo indisponible pour le moment" : "Météo disponible avec le réseau"}
                  </T>
                )}
              </View>
              <View style={{ flexDirection: "row", gap: 16, display: now ? "flex" : "none" }}>
                <Mini Icon={Droplets} value={pct(now?.humidity_pct)} label="Humidité" />
                <Mini Icon={Wind} value={kmh(now?.wind_kmh)} label="Vent, km/h" />
                <Mini Icon={CloudRain} value={now?.rain_mm != null ? `${Math.round(now.rain_mm)} mm` : "—"} label="Pluie" />
              </View>
              {place?.place ? <T style={{ color: colors.onForestMuted, fontSize: 12, fontWeight: "700" }}>{place.place}</T> : null}
            </View>
            <Image source={require("../../assets/brand/fary.png")} style={{ width: 104, height: 112 }} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />
          </View>
        </View>
      </View>

      <View style={[formColumn, { paddingHorizontal: 18, gap: 16, marginTop: -30 }]}>
        <Pressable
          onPress={() => router.push("/conseils")}
          accessibilityRole="button"
          accessibilityLabel={tip ? `Conseil du jour : ${tip.title}` : "Conseils du jour"}
          style={({ pressed }) => [styles.advice, pressed && { opacity: 0.92 }]}
        >
          <Volume2 size={24} color={colors.night} strokeWidth={2.2} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={{ color: colors.night, fontSize: 17, fontWeight: "700" }}>{UI[lang].title}</T>
            {tip ? (
              <T style={{ color: colors.night, fontSize: 13, fontWeight: "700", opacity: 0.75 }} numberOfLines={1}>
                {tip.title}
              </T>
            ) : null}
          </View>
          <Pressable onPress={() => void listen()} accessibilityRole="button" accessibilityLabel={playing === "playing" ? "Arrêter" : "Écouter le conseil"} hitSlop={8} style={styles.play}>
            {playing === "loading" ? (
              <ActivityIndicator color={colors.gold} size="small" />
            ) : playing === "playing" ? (
              <Pause size={20} color={colors.gold} fill={colors.gold} />
            ) : (
              <Play size={20} color={colors.gold} fill={colors.gold} />
            )}
          </Pressable>
        </Pressable>

        <View style={styles.grid}>
          {tiles.map((t) => (
            <Pressable
              key={t.label}
              onPress={t.onPress}
              accessibilityRole="button"
              accessibilityLabel={t.label}
              style={({ pressed }) => [styles.tile, t.gold && { backgroundColor: colors.gold }, pressed && { opacity: 0.88 }]}
            >
              <t.Icon size={34} color={t.gold ? colors.night : colors.forest} strokeWidth={1.9} />
              <T style={{ fontSize: 15, fontWeight: "700", color: t.gold ? colors.night : colors.ink }}>{t.label}</T>
              {t.dot ? <View style={[styles.dot, { top: 12, right: 14, borderColor: colors.canvas }]} /> : null}
            </Pressable>
          ))}
        </View>

        <SyncStrip workspace={workspace ?? "personal"} />
        <PushCard personal />
        {weather?.alerts.length ? (
          <Pressable onPress={() => router.push("/alertes")} accessibilityRole="button" style={styles.alert}>
            <Hand size={20} color={colors.warning} />
            <T style={{ flex: 1, color: colors.warning, fontWeight: "700" }} numberOfLines={2}>
              {weather.alerts[0]?.title}
            </T>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Mini({ Icon, value, label }: { Icon: LucideIcon; value: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }} accessibilityLabel={`${label} : ${value}`}>
      <Icon size={15} color={colors.onForestMuted} strokeWidth={2.2} />
      <T style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 20, paddingBottom: 52 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 10, right: 11, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.forest },
  advice: { minHeight: 68, borderRadius: 24, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 18, paddingRight: 10, ...shadow.card },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.night, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: { width: "30.8%", flexGrow: 1, height: 112, borderRadius: 26, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 10, ...shadow.card },
  alert: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 20, backgroundColor: colors.warningBg },
});
