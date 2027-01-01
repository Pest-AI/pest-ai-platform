import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Check, ChevronLeft, ChevronRight, LifeBuoy, MapPin, Pause, Play } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton, bandTitleStyle } from "@/components/agent-ui";
import { FieldArt, type FieldArtKind, ShortcutArt } from "@/components/home-art";
import { Alert, T } from "@/components/ui";
import { canPlayAudio, useAdviceAudio } from "@/lib/advice-audio";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { type AdviceList, UI } from "@/lib/producer";
import { notedToday, noteAdvice, orderAdvice } from "@/lib/producer-home";
import { LANG_SHORT, type ProducerLang, producerLang, setProducerLang } from "@/lib/producer-lang";
import { useSession } from "@/lib/session";
import { colors, shadow, radius } from "@/theme";

/** Illustration de chaque type de conseil (mêmes dessins que l'app agent, 2027). */
const KIND_ART: Record<string, FieldArtKind | "weigh"> = {
  delay: "report",
  step: "route",
  weather: "weather",
  climate: "weather",
  stage: "cycle",
  production: "weigh",
  soil: "soil",
  agronomist: "farmer",
};

/**
 * Conseil du jour (lot 20B, maquette « Conseil du jour ») : un conseil à la fois, à écouter avec
 * la voix de Fary, puis « C'est noté » pour passer au suivant. En wolof ou en français ; lisible
 * sans réseau dans la dernière copie (la voix demande le réseau).
 */
export default function AdviceScreen() {
  const { status, workspace, me, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<ProducerLang>("fr");
  const [data, setData] = useState<AdviceList | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [noted, setNoted] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const audio = useAdviceAudio(workspace, lang, expire);
  const t = UI[data?.language === "wo" ? "wo" : "fr"];

  const load = useCallback(
    (language: ProducerLang) => {
      if (!workspace) return;
      setLoading(true);
      void cachedGet<AdviceList>(api, "/api/v1/me/advice/", { workspace, query: { lang: language } })
        .then((r) => {
          setData(r.data);
          setOffline(r.offline);
          setFailed(false);
        })
        .catch((e) => (e instanceof SessionExpiredError ? expire() : setFailed(true)))
        .finally(() => setLoading(false));
    },
    [workspace, expire],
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

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const items = data ? orderAdvice(data.items, noted) : [];
  const item = items[Math.min(index, Math.max(0, items.length - 1))];
  const playing = item && audio.playing === item.id;
  // Lot 25E : le message vocal de l'agronome s'écoute même sans la voix de synthèse.
  const recorded = Boolean(item?.recorded);
  const voice = (Boolean(data?.voice_available) || recorded) && canPlayAudio() && !offline;
  const listen = recorded
    ? `Écouter votre agronome${item?.audio_seconds ? ` (${item.audio_seconds} s)` : ""}`
    : t.listen;

  const switchLang = () => {
    const next: ProducerLang = lang === "wo" ? "fr" : "wo";
    audio.stop();
    setLang(next);
    void setProducerLang(api, next);
    load(next);
  };

  const done = async () => {
    if (!item) return;
    audio.stop();
    setNoted(await noteAdvice(item.id));
    if (index >= items.length - 1) router.canGoBack() ? router.back() : router.replace("/accueil");
    else setIndex(index + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={[formColumn, { gap: 14 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
              <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
                {t.title}
              </T>
              <Pressable onPress={switchLang} accessibilityRole="button" accessibilityLabel="Changer de langue" style={styles.lang}>
                <T style={{ color: "#fff", fontWeight: "600" }}>{LANG_SHORT[lang]}</T>
              </Pressable>
            </View>
            <Image source={require("../assets/brand/fary.png")} style={styles.fary} resizeMode="contain" accessibilityLabel="Fary, la mascotte PEST AI" />

            {loading && !data ? (
              <ActivityIndicator color="#fff" style={{ marginVertical: 30 }} />
            ) : item ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <View style={[styles.kind, item.urgent && { backgroundColor: colors.dangerBg }]}>
                    {KIND_ART[item.kind] === "weigh" ? <ShortcutArt kind="weigh" size={44} /> : <FieldArt kind={(KIND_ART[item.kind] ?? "cycle") as FieldArtKind} size={44} />}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T style={{ color: "#fff", fontSize: 24, fontWeight: "600" }} numberOfLines={2}>
                      {item.title}
                    </T>
                    {item.parcel.local_name || item.parcel.agroid ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                        <MapPin size={14} color={colors.onForestMuted} />
                        <T style={{ color: colors.onForestMuted, fontSize: 13, fontWeight: "500" }} numberOfLines={1}>
                          {item.parcel.local_name || item.parcel.agroid}
                        </T>
                      </View>
                    ) : null}
                  </View>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                  {voice ? (
                    <Pressable
                      onPress={() => void audio.toggle(item.id)}
                      accessibilityRole="button"
                      accessibilityLabel={playing ? t.stop : listen}
                      style={({ pressed }) => [styles.play, pressed && { opacity: 0.85 }]}
                    >
                      {audio.loading === item.id ? (
                        <ActivityIndicator color={colors.night} />
                      ) : playing ? (
                        <Pause size={30} color={colors.night} fill={colors.night} />
                      ) : (
                        <Play size={30} color={colors.night} fill={colors.night} />
                      )}
                    </Pressable>
                  ) : null}
                  <T style={{ flex: 1, color: colors.onForestMuted, fontWeight: "600" }}>
                    {audio.loading === item.id ? t.preparing : voice ? (playing ? t.stop : listen) : offline ? "Voix disponible avec le réseau" : ""}
                  </T>
                  {items.length > 1 ? (
                    <T style={{ color: "#fff", fontWeight: "600" }}>
                      {Math.min(index, items.length - 1) + 1}/{items.length}
                    </T>
                  ) : null}
                </View>
              </>
            ) : (
              <T style={{ color: "#fff", fontSize: 18, fontWeight: "600", marginVertical: 20 }}>{failed ? "Conseils disponibles avec le réseau." : t.empty}</T>
            )}
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -24, gap: 12 }]}>
          {audio.error ? <Alert>{audio.error}</Alert> : null}
          {item ? (
            <>
              <View style={styles.text}>
                <T style={{ fontSize: 17, lineHeight: 25 }}>{item.text}</T>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {index > 0 ? (
                  <Pressable onPress={() => setIndex(index - 1)} accessibilityRole="button" accessibilityLabel="Conseil précédent" style={styles.side}>
                    <ChevronLeft size={24} color={colors.forest} />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => void done()} accessibilityRole="button" style={({ pressed }) => [styles.ok, pressed && { opacity: 0.88 }]}>
                  <View style={styles.okTick}>
                    <Check size={20} color={colors.leaf} strokeWidth={3} />
                  </View>
                  <T style={{ color: "#fff", fontSize: 18, fontWeight: "600" }}>C&apos;est noté</T>
                </Pressable>
                {index < items.length - 1 ? (
                  <Pressable onPress={() => setIndex(index + 1)} accessibilityRole="button" accessibilityLabel="Conseil suivant" style={styles.side}>
                    <ChevronRight size={24} color={colors.forest} />
                  </Pressable>
                ) : null}
              </View>
            </>
          ) : null}
          <Pressable onPress={() => router.push("/demande-aide")} accessibilityRole="button" style={styles.help}>
            <LifeBuoy size={20} color={colors.forest} />
            <T style={{ color: colors.forest, fontWeight: "600" }}>{t.help}</T>
          </Pressable>
          {offline ? <T style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>Copie gardée sur le téléphone.</T> : null}
          {data && data.language !== lang ? <T style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>Conseils en français pour l&apos;instant.</T> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 44 },
  lang: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  fary: { width: 120, height: 120, alignSelf: "center" },
  kind: { width: 64, height: 64, borderRadius: 20, backgroundColor: "#F3F7F4", alignItems: "center", justifyContent: "center" },
  play: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  text: { backgroundColor: colors.canvas, borderRadius: 24, padding: 18, ...shadow.card },
  ok: { flex: 1, height: 64, borderRadius: 22, backgroundColor: colors.leaf, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  okTick: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  side: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", ...shadow.card },
  help: { height: 56, borderRadius: 20, backgroundColor: colors.brand50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
