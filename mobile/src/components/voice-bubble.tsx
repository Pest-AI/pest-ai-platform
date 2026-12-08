/**
 * Lecteur d'un message vocal (lot 19D) : bouton or Lecture/Pause, onde stylisée, durée.
 * Le son est demandé à l'API (avec la session) au premier appui, puis gardé le temps de l'écran.
 */
import { Loader, Pause, Play } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { clock } from "@/lib/voice-recorder";
import { colors } from "@/theme";

const BARS = [8, 14, 22, 12, 26, 18, 10, 24, 28, 16, 12, 22, 26, 14, 8, 18];

export function VoiceBubble({
  path,
  url,
  workspace,
  seconds,
  tint = colors.danger,
  dark,
  onExpired,
}: {
  /** Chemin de l'API qui sert le son (ou `url` pour un son déjà sur le téléphone). */
  path?: string;
  url?: string;
  workspace?: string;
  seconds?: number | null;
  tint?: string;
  dark?: boolean;
  onExpired?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);
  useEffect(() => {
    player.current?.pause();
    player.current = null;
    setPlaying(false);
  }, [path, url]);

  const toggle = async () => {
    if (playing) {
      player.current?.pause();
      setPlaying(false);
      return;
    }
    setFailed(false);
    try {
      if (!player.current) {
        setLoading(true);
        let src = url;
        if (!src && path) {
          const blob = await api.request<Blob>(path, { workspace, as: "blob" });
          src = URL.createObjectURL(blob);
        }
        if (!src) return;
        player.current = new globalThis.Audio(src);
        player.current.onended = () => setPlaying(false);
      }
      await player.current.play();
      setPlaying(true);
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired?.();
      else setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const Icon = loading ? Loader : playing ? Pause : Play;
  return (
    <View style={[styles.row, dark && { backgroundColor: "rgba(255,255,255,0.08)" }]}>
      <Pressable
        onPress={() => void toggle()}
        accessibilityRole="button"
        accessibilityLabel={playing ? "Pause" : "Écouter le message vocal"}
        style={({ pressed }) => [styles.play, pressed && { opacity: 0.85 }]}
      >
        <Icon size={18} color={colors.night} fill={playing || loading ? "none" : colors.night} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.wave} aria-hidden>
        {BARS.map((h, i) => (
          <View key={i} style={{ width: 3, height: h, borderRadius: 2, backgroundColor: tint, opacity: playing ? 1 : 0.8 }} />
        ))}
      </View>
      <T style={{ fontSize: 13, fontWeight: "700", color: dark ? "#fff" : colors.ink }}>
        {failed ? "Indisponible" : seconds ? clock(seconds) : ""}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 999, backgroundColor: colors.surface, paddingVertical: 6, paddingLeft: 6, paddingRight: 14 },
  play: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  wave: { flex: 1, flexDirection: "row", alignItems: "center", gap: 3, height: 28, overflow: "hidden" },
});
