/**
 * Écouter son diagnostic (01/01/2027) : le serveur prépare l'audio de ce que l'écran affiche
 * (`/diagnostics/{id}/listen/`, voix ADIA) ; le téléphone ne choisit pas le texte.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, NetworkError, SessionExpiredError } from "./api";
import { api } from "./client";

export type VoiceState = "idle" | "loading" | "playing";

/** `stage` : étape de la demande (statut) ; l'audio change quand elle change. */
export function useDiagnosticVoice(id: string, stage: string, workspace: string, onExpired: () => void) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => audio.current?.pause(), []);
  // Une autre étape de la demande : l'ancien audio ne correspond plus.
  useEffect(() => {
    audio.current?.pause();
    audio.current = null;
    setState("idle");
  }, [id, stage]);

  const toggle = useCallback(async () => {
    setError(null);
    if (state === "playing") {
      audio.current?.pause();
      return setState("idle");
    }
    if (state === "loading") return;
    setState("loading");
    try {
      const blob = await api.request<Blob>(`/api/v1/diagnostics/${id}/listen/`, { method: "POST", workspace, as: "blob" });
      const player = new globalThis.Audio(URL.createObjectURL(blob));
      player.onended = () => setState("idle");
      audio.current = player;
      await player.play();
      setState("playing");
    } catch (e) {
      setState("idle");
      if (e instanceof SessionExpiredError) onExpired();
      else if (e instanceof NetworkError) setError("Écoute possible avec le réseau.");
      else setError(e instanceof ApiError && e.message ? e.message : "Lecture impossible pour l'instant.");
    }
  }, [id, workspace, state, onExpired]);

  return { state, error, toggle };
}
