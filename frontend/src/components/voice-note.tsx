"use client";

import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  MAX_SECONDS,
  type Recorder,
  type Recording,
  canRecord,
  clock,
  startRecording,
  toBase64,
} from "@/lib/voice-recorder";

type Voice = Recording & { data: string };

/**
 * Lot 38 : bouton « Note vocale » réutilisable. Enregistre dans le navigateur, puis place le son
 * dans des champs cachés (audio_data, audio_mime, audio_seconds) du formulaire qui l'entoure.
 */
export function VoiceNote({
  onChange,
}: {
  onChange?: (hasVoice: boolean) => void;
}) {
  const [voice, setVoice] = useState<Voice | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recorder = useRef<Recorder | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capacité du navigateur, lue une fois
    setSupported(canRecord());
    return () => recorder.current?.cancel();
  }, []);
  useEffect(
    () => () => {
      if (voice) URL.revokeObjectURL(voice.url);
    },
    [voice],
  );

  const set = (v: Voice | null) => {
    setVoice(v);
    onChange?.(Boolean(v));
  };

  const start = async () => {
    setError(null);
    setSeconds(0);
    try {
      recorder.current = await startRecording(setSeconds, async (r) => {
        setRecording(false);
        try {
          set({ ...r, data: await toBase64(r.blob) });
        } catch {
          setError("La note n'a pas pu être préparée : recommencez.");
        }
      });
      setRecording(true);
    } catch {
      setError(
        "Micro inaccessible : autorisez le micro pour ce site dans le navigateur.",
      );
    }
  };

  if (!supported) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {voice ? (
        <>
          <input type="hidden" name="audio_data" value={voice.data} />
          <input type="hidden" name="audio_mime" value={voice.mime} />
          <input type="hidden" name="audio_seconds" value={voice.seconds} />
          <audio controls src={voice.url} className="h-10 max-w-full">
            <track kind="captions" />
          </audio>
          <span className="text-[12.5px] text-muted">
            {clock(voice.seconds)}
          </span>
          <button
            type="button"
            onClick={() => {
              set(null);
              void start();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[13px] font-semibold hover:bg-subtle"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Recommencer
          </button>
          <button
            type="button"
            onClick={() => set(null)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-danger hover:bg-danger-bg"
          >
            <Trash2 className="size-3.5" aria-hidden /> Supprimer
          </button>
        </>
      ) : recording ? (
        <>
          <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-danger">
            <span
              className="size-2.5 animate-pulse rounded-full bg-danger"
              aria-hidden
            />
            {clock(seconds)} / {clock(MAX_SECONDS)}
          </span>
          <button
            type="button"
            onClick={() => recorder.current?.stop()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-deep px-4 text-[13px] font-bold text-white hover:bg-forest"
          >
            <Square className="size-3.5" aria-hidden /> Arrêter
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => void start()}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-canvas px-4 text-[13px] font-bold hover:bg-subtle"
        >
          <Mic className="size-3.5" aria-hidden /> Note vocale
        </button>
      )}
      {error ? (
        <span className="w-full text-[12.5px] text-danger">{error}</span>
      ) : null}
    </div>
  );
}
