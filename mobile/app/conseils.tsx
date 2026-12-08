import { Image } from "expo-image";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, CloudRain, Pause, Shovel, Sprout, TriangleAlert, Volume2, Wheat, Wrench } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert, Button, Card, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { formColumn } from "@/lib/layout";
import { cachedGet } from "@/lib/offline-cache";
import {
  type AdviceItem,
  type AdviceList,
  type Lang,
  UI,
  groupByParcel,
} from "@/lib/producer";
import { useSession } from "@/lib/session";
import { store } from "@/lib/storage";
import { colors, radius } from "@/theme";

const LANG_KEY = "pestai:producer-lang";
const ICONS = {
  delay: TriangleAlert,
  step: Wrench,
  weather: CloudRain,
  stage: Sprout,
  production: Wheat,
  soil: Shovel,
} as const;

/**
 * Conseils du jour du producteur (lot 7) : retards, travaux, météo, stade, récolte attendue.
 * En français ou en wolof ; « Écouter » lit le conseil avec la voix de Fary (ADIA TTS, par le
 * serveur). Lisible sans réseau depuis la dernière copie ; la voix demande le réseau.
 */
export default function AdviceScreen() {
  const { status, workspace, expire } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("fr");
  const [data, setData] = useState<AdviceList | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const t = UI[data?.language === "wo" ? "wo" : "fr"];
  const canPlay =
    Platform.OS === "web" && typeof globalThis.Audio === "function";

  useEffect(() => {
    void store.get(LANG_KEY).then((v) => v === "wo" && setLang("wo"));
    return () => audio.current?.pause();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!workspace) return;
      let alive = true;
      setLoading(true);
      void (async () => {
        try {
          const r = await cachedGet<AdviceList>(api, "/api/v1/me/advice/", {
            workspace,
            query: { lang },
          });
          if (!alive) return;
          setData(r.data);
          setOffline(r.offline);
          setError(null);
        } catch (e) {
          if (e instanceof SessionExpiredError) expire();
          else if (alive)
            setError(
              e instanceof Error ? e.message : "Conseils indisponibles.",
            );
        } finally {
          if (alive) setLoading(false);
        }
      })();
      return () => {
        alive = false;
      };
    }, [workspace, lang, expire]),
  );

  if (status === "signedOut") return <Redirect href="/connexion" />;
  if (!workspace) return <Redirect href="/espaces" />;

  const choose = (next: Lang) => {
    audio.current?.pause();
    setPlaying(null);
    setLang(next);
    void store.set(LANG_KEY, next);
  };

  const listen = async (item: AdviceItem) => {
    if (playing === item.id) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    setBusy(item.id);
    setError(null);
    try {
      const blob = await api.request<Blob>("/api/v1/me/advice/audio/", {
        method: "POST",
        body: { id: item.id, lang },
        workspace,
        as: "blob",
      });
      const player = new globalThis.Audio(URL.createObjectURL(blob));
      player.onended = () => setPlaying(null);
      audio.current = player;
      await player.play();
      setPlaying(item.id);
    } catch (e) {
      if (e instanceof SessionExpiredError) expire();
      else if (e instanceof NetworkError)
        setError(
          `${t.preparing} ${lang === "wo" ? "Jéemaatal ci benn simili." : "Réessayez dans une minute."}`,
        );
      else setError(e instanceof ApiError ? e.message : "Lecture impossible.");
    } finally {
      setBusy(null);
    }
  };

  const groups = groupByParcel(data?.items ?? []);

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
            router.canGoBack() ? router.back() : router.replace("/accueil")
          }
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <T
          style={{ flex: 1, fontSize: 20, fontWeight: "700" }}
          accessibilityRole="header"
        >
          {t.title}
        </T>
      </View>

      <View style={styles.fary}>
        <Image
          source={require("../assets/brand/fary.png")}
          style={styles.faryImage}
          contentFit="contain"
          accessibilityLabel="Fary"
        />
        <View style={{ flex: 1, gap: 10 }}>
          <T style={{ fontSize: 15, lineHeight: 21 }}>{t.intro}</T>
          <View style={styles.toggle} accessibilityRole="radiogroup">
            {(["fr", "wo"] as const).map((l) => (
              <Pressable
                key={l}
                onPress={() => choose(l)}
                accessibilityRole="radio"
                accessibilityState={{ checked: lang === l }}
                style={[styles.toggleItem, lang === l && styles.toggleOn]}
              >
                <T style={[styles.toggleText, lang === l && { color: "#fff" }]}>
                  {l === "fr" ? "Français" : "Wolof"}
                </T>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {lang === "wo" && data && !data.wolof_available ? (
        <Alert tone="info">
          Le wolof arrive bientôt : les textes sont en cours de relecture.
          Conseils en français pour l&apos;instant.
        </Alert>
      ) : null}
      {offline ? (
        <Alert tone="warning">
          Sans réseau : derniers conseils gardés sur le téléphone. La voix
          revient avec le réseau.
        </Alert>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      {loading && !data ? <ActivityIndicator color={colors.forest} /> : null}
      {data && !data.items.length ? (
        <Card style={styles.card}>
          <T style={{ lineHeight: 21 }}>{t.empty}</T>
        </Card>
      ) : null}

      {groups.map((g) => (
        <View key={g.parcel} style={{ gap: 10 }}>
          <T style={styles.section}>{g.parcel}</T>
          {g.items.map((item) => {
            const Icon = ICONS[item.kind as keyof typeof ICONS] ?? Sprout;
            const on = playing === item.id;
            return (
              <Card
                key={item.id}
                style={[styles.card, item.urgent && styles.urgent]}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Icon
                    size={18}
                    color={item.urgent ? colors.danger : colors.leaf}
                  />
                  <T
                    style={{
                      fontWeight: "700",
                      fontSize: 14,
                      color: item.urgent ? colors.danger : colors.ink,
                    }}
                  >
                    {item.title}
                  </T>
                </View>
                <T style={{ fontSize: 16, lineHeight: 23 }}>{item.text}</T>
                {data?.voice_available && canPlay && !offline ? (
                  <Button
                    variant={on ? "primary" : "secondary"}
                    label={
                      busy === item.id ? t.preparing : on ? t.stop : t.listen
                    }
                    loading={busy === item.id}
                    icon={
                      on ? (
                        <Pause size={18} color="#fff" />
                      ) : (
                        <Volume2 size={18} color={colors.forest} />
                      )
                    }
                    onPress={() => void listen(item)}
                    accessibilityLabel={`${on ? t.stop : t.listen} : ${item.title}`}
                    style={{ alignSelf: "flex-start" }}
                  />
                ) : null}
              </Card>
            );
          })}
        </View>
      ))}

      <Button
        variant="secondary"
        label={t.help}
        onPress={() => router.push("/aide")}
      />
    </ScrollView>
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
  fary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    padding: 14,
  },
  faryImage: { width: 84, height: 86 },
  toggle: {
    flexDirection: "row",
    backgroundColor: colors.subtle,
    borderRadius: 999,
    padding: 3,
    alignSelf: "flex-start",
  },
  toggleItem: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  toggleOn: { backgroundColor: colors.forest },
  toggleText: { fontWeight: "700", fontSize: 14, color: colors.forest },
  section: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.muted,
    textTransform: "none",
  },
  card: { padding: 16, gap: 10 },
  urgent: { borderWidth: 1.5, borderColor: colors.danger },
});
