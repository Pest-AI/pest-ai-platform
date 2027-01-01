import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Bell, ChevronLeft, ChevronRight, ShieldCheck, Volume2 } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RoundButton, bandTitleStyle } from "@/components/agent-ui";
import { FieldArt, type FieldArtKind, ShortcutArt } from "@/components/home-art";
import { Alert, T } from "@/components/ui";
import { canPlayAudio, useAdviceAudio } from "@/lib/advice-audio";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import { myWeather } from "@/lib/weather-position";
import { type AlertRow, alertRows } from "@/lib/producer-home";
import { type ProducerLang, producerLang } from "@/lib/producer-lang";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import { colors, shadow, radius } from "@/theme";

type MyWeather = components["schemas"]["MyWeather"];
type AdviceList = components["schemas"]["AdviceList"];

const ALERT_ART: Record<AlertRow["icon"], FieldArtKind> = { pest: "lab", heat: "weather", rain: "water", dry: "weather", weed: "cycle", delay: "route", weather: "weather" };
const TINT: Record<AlertRow["level"], { bg: string; fg: string }> = {
  3: { bg: colors.dangerBg, fg: colors.danger },
  2: { bg: "#FCEFC7", fg: colors.warning },
  1: { bg: colors.brand50, fg: colors.forest },
};

/**
 * Alertes (lot 20B, maquette « Alertes ») : météo qui menace les cultures (forte pluie, chaleur,
 * sécheresse) et retards dans ses champs, du plus grave au moins grave, à écouter quand la voix
 * existe. Les autres nouvelles restent dans « Toutes mes notifications ».
 */
export default function AlertsScreen() {
  const { status, workspace, me, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<AlertRow[] | null>(null);
  const [voice, setVoice] = useState(false);
  const [lang, setLang] = useState<ProducerLang>("fr");
  const audio = useAdviceAudio(workspace, lang, expire);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      void producerLang(me?.preferred_language).then(async (l) => {
        setLang(l);
        const [w, a] = await Promise.all([
          myWeather(api, workspace)
            .then((r) => r.data)
            .catch(() => null),
          cachedGet<AdviceList>(api, "/api/v1/me/advice/", { workspace, query: { lang: l } })
            .then((r) => r.data)
            .catch(() => null),
        ]);
        setVoice(Boolean(a?.voice_available) && canPlayAudio());
        setRows(alertRows(w?.alerts ?? [], a?.items ?? []));
      });
    }, [workspace, me?.preferred_language]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.band, { paddingTop: insets.top + 18 }]}>
          <View style={[formColumn, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
            <RoundButton Icon={ChevronLeft} label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/accueil"))} />
            <T style={[bandTitleStyle, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">
              Alertes
            </T>
          </View>
        </View>

        <View style={[formColumn, { paddingHorizontal: 18, marginTop: -40, gap: 12 }]}>
          {audio.error ? <Alert>{audio.error}</Alert> : null}
          {rows === null ? (
            <ActivityIndicator color={colors.forest} style={{ marginTop: 60 }} />
          ) : rows.length ? (
            rows.map((r) => {
              const tint = TINT[r.level];
              return (
                <View key={r.id} style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: tint.bg }]}>
                    {r.icon === "pest" ? <ShortcutArt kind="diag" size={42} /> : <FieldArt kind={ALERT_ART[r.icon] ?? "weather"} size={42} />}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T style={{ fontSize: 17, fontWeight: "600", flexShrink: 1 }} numberOfLines={2}>
                        {r.title}
                      </T>
                      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 2 }} accessibilityLabel={`Gravité ${r.level} sur 3`}>
                        {[1, 2, 3].map((n) => (
                          <View key={n} style={{ width: 4, height: 4 + n * 3, borderRadius: 2, backgroundColor: n <= r.level ? tint.fg : "#D5E2DB" }} />
                        ))}
                      </View>
                    </View>
                    <T style={{ fontSize: 13, fontWeight: "500", color: colors.muted }} numberOfLines={2}>
                      {r.sub}
                    </T>
                  </View>
                  {r.adviceId && voice ? (
                    <Pressable onPress={() => void audio.toggle(r.adviceId as string)} accessibilityRole="button" accessibilityLabel={`Écouter : ${r.title}`} style={styles.speaker}>
                      {audio.loading === r.adviceId ? <ActivityIndicator color={colors.night} size="small" /> : <Volume2 size={22} color={colors.night} />}
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          ) : (
            <View style={[styles.row, { justifyContent: "center" }]}>
              <ShieldCheck size={24} color={colors.success} />
              <T style={{ fontSize: 16, fontWeight: "600", color: colors.success }}>Aucune alerte en ce moment</T>
            </View>
          )}

          <Pressable onPress={() => router.push("/notifications")} accessibilityRole="button" style={styles.all}>
            <Bell size={20} color={colors.forest} />
            <T style={{ flex: 1, color: colors.forest, fontWeight: "600" }}>Toutes mes notifications</T>
            <ChevronRight size={20} color={colors.forest} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.forest, borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl, paddingHorizontal: 20, paddingBottom: 64 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 84, borderRadius: 24, backgroundColor: colors.canvas, paddingVertical: 10, paddingLeft: 12, paddingRight: 12, ...shadow.card },
  icon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  speaker: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  all: { flexDirection: "row", alignItems: "center", gap: 10, height: 58, borderRadius: 20, backgroundColor: colors.brand50, paddingHorizontal: 16, marginTop: 6 },
});
