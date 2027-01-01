import { useFocusEffect, useRouter } from "expo-router";
import { Bell, ChevronRight, MapPin, MessageCircle, Mic, Pause, Play, Sprout } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CropArt, type CropArtKind, FieldArt, ShortcutArt, SkyArt, StepArt, SunArc } from "@/components/home-art";
import { Section } from "@/components/producer-ui";
import { PushCard } from "@/components/push-card";
import { CardHead, HeadLink, SheetCard } from "@/components/sheet-ui";
import { SyncStrip } from "@/components/sync-strip";
import { T } from "@/components/ui";
import { type ByKind, loadBadges } from "@/lib/badges";
import { api } from "@/lib/client";
import type { Eligibility } from "@/lib/eligibility";
import { greeting, hourText, sunProgress, sunTimes } from "@/lib/home-weather";
import { type Pack, todayIso } from "@/lib/itinerary";
import { loadMyFields } from "@/lib/itinerary-data";
import { formColumn, NAV_CLEARANCE } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { myWeather, weatherCell } from "@/lib/weather-position";
import { initials } from "@/lib/pin";
import { LANG_SHORT, type ProducerLang, producerLang, setProducerLang } from "@/lib/producer-lang";
import { ringProgress, weekTasks } from "@/lib/producer-fields";
import { diagnosticState, harvestSoon, homeServices, type HomeService } from "@/lib/producer-services";
import { kmh, notedToday, orderAdvice, pct, seasonNow, skyArtOf } from "@/lib/producer-home";
import { UI } from "@/lib/producer";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { useSpaceData } from "@/lib/space-data";
import { colors, shadow, radius } from "@/theme";
import { StatusLight } from "@/lib/status-bar";

type MyWeather = components["schemas"]["MyWeather"];
type AdviceList = components["schemas"]["AdviceList"];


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
  const [cell, setCell] = useState<{ lat: number; lon: number } | null>(null);
  const [advice, setAdvice] = useState<AdviceList | null>(null);
  const [elig, setElig] = useState<Eligibility | null>(null);
  const [badges, setBadges] = useState<ByKind | null>(null);
  const [fields, setFields] = useState<Pack | null>(null);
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
        .catch(() => undefined)
        .finally(() => void weatherCell().then(setCell).catch(() => undefined));
      void cachedGet<AdviceList>(api, "/api/v1/me/advice/", { workspace, query: { lang: language } })
        .then((r) => setAdvice(r.data))
        .catch(() => undefined);
      void cachedGet<Eligibility>(api, "/api/v1/me/diagnostic-eligibility/", { workspace })
        .then((r) => setElig(r.data))
        .catch(() => undefined);
      void loadBadges(api).then(setBadges);
      void loadMyFields(workspace)
        .then((r) => setFields(r.pack))
        .catch(() => undefined);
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
  const day = place?.today;
  // Lever et coucher calculés sur le téléphone ; sans position connue, centre du Sénégal
  // (quelques minutes d'écart au plus dans le pays).
  const sun = sunTimes(cell?.lat ?? SENEGAL.lat, cell?.lon ?? SENEGAL.lon, new Date());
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

  const today = todayIso();
  const tasks = fields ? weekTasks(fields, [], today).week.filter((t) => !t.done) : [];
  const crops = (fields?.cycles ?? []).slice(0, 3);
  const taskOf = (id: string) => tasks.find((t) => t.view.cycle.id === id) ?? null;
  const hour = new Date().getHours();

  // Décisions du 01/01/2027 : « Mes services » montre ce qui compte maintenant. Le diagnostic
  // s'ouvre autour des étapes à surveiller ; fermé, il reste grisé avec sa date et mène à l'agent.
  const diag = diagnosticState(elig);
  const TILE: Record<HomeService, { label: string; art: React.ReactNode; onPress: () => void; gold?: boolean; dot?: boolean; muted?: boolean; sub?: string }> = {
    diag: diag.open
      ? { label: "Plante malade", art: <ShortcutArt kind="diag" size={52} />, gold: true, onPress: () => router.push("/maladie"), dot: Boolean(badges?.unread.diagnostic_answered) }
      : { label: "Plante malade", art: <ShortcutArt kind="diag" size={46} />, muted: true, sub: diag.hint, onPress: () => router.push("/demande-aide") },
    travaux: { label: "Mes travaux", art: <FieldArt kind="route" size={50} />, onPress: () => router.push("/travaux"), sub: tasks.length ? `${tasks.length} cette semaine` : undefined },
    aide: { label: "Aide", art: <FieldArt kind="call" size={50} />, onPress: () => router.push("/demande-aide"), dot: Boolean(badges?.unread.help_reply) },
    recolte: { label: "Ma récolte", art: <ShortcutArt kind="weigh" size={50} />, onPress: () => router.push("/recolte") },
  };
  const tiles = homeServices({ diag, tasks: tasks.length, harvest: harvestSoon(fields, today) }).map((k) => TILE[k]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={colors.forest} />}
    >
      <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
        <StatusLight />
        <View style={[formColumn, { gap: 20 }]}>
          <View style={styles.top}>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <T style={{ color: "#fff", fontSize: 25 }} numberOfLines={1}>
                {`${greeting(hour)}, `}
                <T style={{ color: "#fff", fontSize: 25, fontWeight: "600" }}>{first || "bienvenue"}</T>
              </T>
              <T style={{ color: colors.onForestMuted, fontSize: 15 }} numberOfLines={1}>
                {dayText(new Date())}
              </T>
            </View>
            <Pressable onPress={() => router.push("/alertes")} accessibilityRole="button" accessibilityLabel={unread || alertCount ? `Alertes, ${unread + alertCount} à voir` : "Alertes"} style={styles.round}>
              <Bell size={22} color="#fff" strokeWidth={2} />
              {unread || alertCount ? <View style={styles.dot} /> : null}
            </Pressable>
            <Pressable onPress={() => router.push("/profil")} accessibilityRole="button" accessibilityLabel="Mon profil" style={styles.avatar}>
              <T style={{ color: colors.night, fontSize: 17, fontWeight: "600" }}>{initials(first, me?.last_name ?? "")}</T>
            </Pressable>
          </View>

          <Pressable onPress={() => router.push("/demande-aide")} accessibilityRole="button" accessibilityLabel="Poser une question à mon agent" style={({ pressed }) => [styles.ask, pressed && { opacity: 0.85 }]}>
            <MessageCircle size={21} color={colors.onForestMuted} strokeWidth={2} />
            <T style={{ flex: 1, color: colors.onForestMuted, fontSize: 16 }} numberOfLines={1}>
              {lang === "wo" ? "Laaj sa ajaa…" : "Poser une question à mon agent…"}
            </T>
            <Mic size={21} color="#fff" strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <View style={[formColumn, { paddingHorizontal: 18, gap: 16, marginTop: -62 }]}>
        <View style={styles.weatherCard}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <MapPin size={18} color={colors.ink} strokeWidth={2} />
                <T style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
                  {place?.place || seasonNow(new Date())}
                </T>
              </View>
              {now?.temperature_c != null ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <T style={{ fontSize: 50, fontWeight: "500", lineHeight: 58 }} accessibilityLabel={`${Math.round(now.temperature_c)} degrés, ${now.label}`}>
                    {`${Math.round(now.temperature_c)}°C`}
                  </T>
                  <View style={{ gap: 2 }}>
                    {day?.tmax_c != null ? <T style={styles.hl}>{`Max : ${Math.round(day.tmax_c)}°`}</T> : null}
                    {day?.tmin_c != null ? <T style={styles.hl}>{`Min : ${Math.round(day.tmin_c)}°`}</T> : null}
                  </View>
                </View>
              ) : (
                <T style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>
                  {/* Lot 20H : service météo non branché sur ce serveur, ou pas encore de réseau. */}
                  {weather && !weather.realtime_enabled ? "Météo indisponible pour le moment" : "Météo disponible avec le réseau"}
                </T>
              )}
              {now?.label ? <T style={{ color: colors.muted, fontSize: 14 }}>{now.label}</T> : null}
            </View>
            <SkyArt sky={skyArtOf(now?.weather_code)} night={hour >= 19 || hour < 6} size={92} />
          </View>

          {now ? (
            <>
              <View style={styles.dash} />
              <View style={{ flexDirection: "row" }}>
                <Stat label="Humidité" value={pct(now.humidity_pct)} />
                <Stat label="Pluie" value={now.rain_mm != null ? `${Math.round(now.rain_mm)} mm` : "—"} />
                <Stat label="Risque pluie" value={day?.rain_chance_pct != null ? `${day.rain_chance_pct} %` : "—"} />
                <Stat label="Vent" value={now.wind_kmh != null ? `${kmh(now.wind_kmh)} km/h` : "—"} />
              </View>
            </>
          ) : null}

          {sun ? (
            <View style={styles.sunRow} accessible accessibilityLabel={`Lever du soleil ${hourText(sun.sunrise)}, coucher ${hourText(sun.sunset)}`}>
              <View>
                <T style={styles.sunTime}>{hourText(sun.sunrise)}</T>
                <T style={styles.sunLabel}>Lever</T>
              </View>
              <View style={{ flex: 1, alignItems: "center" }}>
                <SunArc progress={sunProgress(new Date(), sun)} width={140} height={48} />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <T style={styles.sunTime}>{hourText(sun.sunset)}</T>
                <T style={styles.sunLabel}>Coucher</T>
              </View>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={() => router.push("/conseils")}
          accessibilityRole="button"
          accessibilityLabel={tip ? `Conseil du jour : ${tip.text}` : "Conseils du jour"}
          style={({ pressed }) => [styles.advice, pressed && { opacity: 0.92 }]}
        >
          <Image source={require("../../assets/brand/fary.png")} style={{ width: 58, height: 62 }} resizeMode="contain" accessibilityElementsHidden />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <T style={{ color: colors.night, fontSize: 13, opacity: 0.75 }}>{UI[lang].title}</T>
              <Pressable onPress={toggleLang} accessibilityRole="button" accessibilityLabel={`Langue : ${lang === "wo" ? "wolof" : "français"}. Changer`} hitSlop={8} style={styles.langChip}>
                <T style={{ color: colors.night, fontSize: 12, fontWeight: "500" }}>{LANG_SHORT[lang]}</T>
              </Pressable>
            </View>
            <T style={{ color: colors.night, fontSize: 16, fontWeight: "500", lineHeight: 21 }} numberOfLines={2}>
              {tip ? tip.text : "Rien de nouveau aujourd'hui"}
            </T>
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

        <Section>Mes services</Section>
        <View style={styles.grid}>
          {tiles.map((t) => (
            <Pressable
              key={t.label}
              onPress={t.onPress}
              accessibilityRole="button"
              accessibilityLabel={t.sub ? `${t.label}. ${t.sub}` : t.label}
              style={({ pressed }) => [styles.tile, t.gold && { backgroundColor: colors.gold }, t.muted && styles.tileMuted, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }]}
            >
              <View style={t.muted ? { opacity: 0.45 } : undefined}>{t.art}</View>
              <T style={{ fontSize: 14, fontWeight: "500", color: t.gold ? colors.night : t.muted ? colors.muted : colors.ink, textAlign: "center" }} numberOfLines={1}>
                {t.label}
              </T>
              {t.sub ? (
                <T style={{ fontSize: 11.5, color: t.muted ? colors.warning : colors.muted, textAlign: "center", marginTop: -4 }} numberOfLines={2}>
                  {t.sub}
                </T>
              ) : null}
              {t.dot ? <View style={[styles.dot, { top: 12, right: 14, borderColor: t.gold ? colors.gold : colors.canvas }]} /> : null}
            </Pressable>
          ))}
        </View>

        {weather?.alerts.length ? (
          <Pressable onPress={() => router.push("/alertes")} accessibilityRole="button" style={({ pressed }) => [styles.alert, pressed && { opacity: 0.9 }]}>
            <FieldArt kind="weather" size={36} />
            <T style={{ flex: 1, color: colors.warning, fontWeight: "500", lineHeight: 20 }} numberOfLines={2}>
              {weather.alerts[0]?.title}
            </T>
            <ChevronRight size={18} color={colors.warning} />
          </Pressable>
        ) : null}

        {crops.length ? (
          <SheetCard>
            <CardHead art="cycle" title="Mes cultures" right={<HeadLink label="Tout voir" onPress={() => router.push("/champs")} />} />
            {crops.map((c, i) => {
              const task = taskOf(c.id);
              const progress = ringProgress(c);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => router.push({ pathname: "/champs", params: { cycle: c.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.crop}, ${c.parcel.local_name || c.parcel.agroid}${task ? `, à faire : ${task.step.title}` : ""}`}
                  style={({ pressed }) => [styles.crop, i > 0 && styles.cropLine, pressed && { opacity: 0.85 }]}
                >
                  <View style={styles.cropArt}>{CROP_ART.has(c.crop_code) ? <CropArt kind={c.crop_code as CropArtKind} size={40} /> : <Sprout size={28} color={colors.forest} />}</View>
                  <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                      <T style={{ fontSize: 16, fontWeight: "500" }} numberOfLines={1}>
                        {c.crop}
                      </T>
                      <T style={{ fontSize: 13, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
                        {c.parcel.local_name || c.parcel.agroid}
                      </T>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
                    </View>
                    <T style={{ fontSize: 13, color: task?.step.state === "late" ? colors.danger : colors.muted }} numberOfLines={1}>
                      {task ? `${task.when} : ${task.step.title}` : c.day != null && c.day >= 0 ? `Jour ${c.day}${c.stage ? ` · ${c.stage}` : ""}` : c.stage}
                    </T>
                  </View>
                  <ChevronRight size={18} color={colors.muted} />
                </Pressable>
              );
            })}
          </SheetCard>
        ) : null}

        <SyncStrip workspace={workspace ?? "personal"} />
        <PushCard personal />
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 4 }} accessible accessibilityLabel={`${label} : ${value}`}>
      <T style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
        {label}
      </T>
      <T style={{ fontSize: 16, fontWeight: "500" }} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

const SENEGAL = { lat: 14.5, lon: -14.5 };

/** « Vendredi 1 janvier ». */
function dayText(d: Date): string {
  const t = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const CROP_ART = new Set<string>(["rice", "onion", "tomato", "maize", "chili", "cabbage", "potato", "okra", "sweet_potato"]);

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 90 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 10, right: 11, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.forest },
  ask: { flexDirection: "row", alignItems: "center", gap: 12, height: 56, borderRadius: 999, paddingHorizontal: 20, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  weatherCard: { backgroundColor: colors.canvas, borderRadius: radius.xl, padding: 20, gap: 16, ...shadow.card },
  hl: { color: colors.muted, fontSize: 14 },
  dash: { borderTopWidth: 1.5, borderStyle: "dashed", borderColor: "#D5DDD8" },
  sunRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  sunTime: { fontSize: 16, fontWeight: "500" },
  sunLabel: { color: colors.muted, fontSize: 13 },
  langChip: { paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: "rgba(27,29,28,0.1)", justifyContent: "center" },
  advice: { minHeight: 84, borderRadius: 26, backgroundColor: colors.gold, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 12, paddingRight: 12, ...shadow.card },
  play: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.night, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tileMuted: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderStyle: "dashed", shadowOpacity: 0, elevation: 0 },
  tile: { width: "30.8%", flexGrow: 1, minHeight: 118, borderRadius: 26, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 6, ...shadow.card },
  alert: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 22, backgroundColor: colors.warningBg },
  crop: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  cropLine: { borderTopWidth: 1, borderTopColor: colors.line },
  cropArt: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.subtle, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.leaf },
});
