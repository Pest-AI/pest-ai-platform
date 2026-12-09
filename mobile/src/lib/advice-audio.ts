/**
 * Lecture à voix haute d'un conseil (lot 20B) : l'audio est préparé par le serveur
 * (`/me/advice/audio/`), en wolof ou en français. Un seul conseil joue à la fois.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { NetworkError, SessionExpiredError } from "./api";
import { api } from "./client";
import type { ProducerLang } from "./producer-lang";

export const canPlayAudio = () => Platform.OS === "web" && typeof globalThis.Audio === "function";

export function useAdviceAudio(workspace: string | null, lang: ProducerLang, onExpired: () => void) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = useCallback(
    async (id: string) => {
      setError(null);
      if (playing === id) {
        audio.current?.pause();
        setPlaying(null);
        return;
      }
      audio.current?.pause();
      setPlaying(null);
      setLoading(id);
      try {
        const blob = await api.request<Blob>("/api/v1/me/advice/audio/", {
          method: "POST",
          body: { id, lang },
          workspace: workspace ?? undefined,
          as: "blob",
        });
        const player = new globalThis.Audio(URL.createObjectURL(blob));
        player.onended = () => setPlaying(null);
        audio.current = player;
        await player.play();
        setPlaying(id);
      } catch (e) {
        if (e instanceof SessionExpiredError) onExpired();
        else if (e instanceof NetworkError) setError("Écoute possible avec le réseau.");
        else setError("Lecture impossible pour l'instant.");
      } finally {
        setLoading(null);
      }
    },
    [playing, lang, workspace, onExpired],
  );

  return { playing, loading, error, toggle, stop: () => (audio.current?.pause(), setPlaying(null)) };
}
