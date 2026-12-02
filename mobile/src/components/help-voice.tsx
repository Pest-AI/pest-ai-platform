import { Pause, Play } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { Button, T } from "@/components/ui";
import { SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import type { HelpRequest } from "@/lib/producer";
import { clock } from "@/lib/voice-recorder";
import { colors } from "@/theme";

/** Message vocal d'une demande d'aide, côté agent (lot 8) : écoute, résumé, transcription. */
export function HelpVoice({
  req,
  workspace,
  onExpired,
}: {
  req: HelpRequest;
  workspace: string;
  onExpired: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showText, setShowText] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);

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
        const blob = await api.request<Blob>(
          `/api/v1/help-requests/${req.id}/audio/`,
          {
            workspace,
            as: "blob",
          },
        );
        player.current = new globalThis.Audio(URL.createObjectURL(blob));
        player.current.onended = () => setPlaying(false);
      }
      await player.current.play();
      setPlaying(true);
    } catch (e) {
      if (e instanceof SessionExpiredError) onExpired();
      else setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        gap: 8,
        backgroundColor: colors.surface,
        borderRadius: 12,
        padding: 12,
      }}
    >
      <Button
        variant="secondary"
        label={`${playing ? "Pause" : "Écouter le message"}${req.audio_seconds ? ` · ${clock(req.audio_seconds)}` : ""}`}
        icon={
          playing ? (
            <Pause size={16} color={colors.forest} />
          ) : (
            <Play size={16} color={colors.forest} />
          )
        }
        loading={loading}
        onPress={() => void toggle()}
      />
      {failed ? (
        <T style={{ color: colors.danger, fontSize: 13 }}>
          Lecture impossible : vérifiez le réseau.
        </T>
      ) : null}
      {req.voice_status === "pending" ? (
        <T style={{ color: colors.muted, fontSize: 13 }}>
          Transcription en cours…
        </T>
      ) : null}
      {req.summary ? (
        <T style={{ fontSize: 15 }}>
          <T style={{ fontWeight: "700" }}>Résumé : </T>
          {req.summary}
        </T>
      ) : null}
      {req.transcript ? (
        <T
          onPress={() => setShowText((v) => !v)}
          accessibilityRole="button"
          style={{ color: colors.muted, fontSize: 13 }}
        >
          {showText
            ? `Transcription automatique (à vérifier à l'écoute) : ${req.transcript}`
            : "Voir la transcription automatique"}
        </T>
      ) : null}
      {req.voice_status === "failed" && req.voice_error ? (
        <T style={{ color: colors.muted, fontSize: 13 }}>{req.voice_error}</T>
      ) : null}
    </View>
  );
}
