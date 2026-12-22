"use client";

import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_SECONDS,
  type Recorder,
  type Recording,
  canRecord,
  clock,
  startRecording,
  toBase64,
} from "@/lib/voice-recorder";

import { type AdviceState, sendAdvice } from "./actions";

const MAX = 600;

/**
 * Lot 25D et 25E : titre, puis le conseil écrit, vocal ou les deux. La coopérative et la
 * culture sont choisies au-dessus. Le formulaire repart à zéro après l'envoi.
 */
export function AdviceForm({
  organization,
  crop,
  disabled,
}: {
  organization: string;
  crop: string;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState<AdviceState, FormData>(
    sendAdvice,
    { status: "idle" },
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-3"
      key={state.status === "done" ? state.message : "form"}
    >
      <input type="hidden" name="organization" value={organization} />
      <input type="hidden" name="crop" value={crop} />
      <label className="flex flex-col gap-1.5 text-[13.5px] font-semibold">
        Titre
        <Input
          name="title"
          required
          minLength={3}
          maxLength={80}
          placeholder="Ex. : Désherber avant l'urée"
        />
      </label>
      <AdviceBody pending={pending} disabled={disabled} />
      {state.status === "error" ? (
        <span className="text-[13px] text-danger">{state.message}</span>
      ) : state.status === "done" ? (
        <span className="text-[13px] font-semibold text-success">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

type Voice = Recording & { data: string };

/** Le conseil écrit et le message vocal ; l'un des deux suffit. */
function AdviceBody({
  pending,
  disabled,
}: {
  pending: boolean;
  disabled: boolean;
}) {
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Voice | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recorder = useRef<Recorder | null>(null);

  useEffect(() => {
    // Lu après l'hydratation : le serveur ne connaît pas le navigateur.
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

  const start = async () => {
    setError(null);
    setSeconds(0);
    try {
      recorder.current = await startRecording(setSeconds, async (r) => {
        setRecording(false);
        try {
          setVoice({ ...r, data: await toBase64(r.blob) });
        } catch {
          setError("Le message n'a pas pu être préparé : recommencez.");
        }
      });
      setRecording(true);
    } catch {
      setError(
        "Micro inaccessible : autorisez le micro pour ce site dans le navigateur.",
      );
    }
  };

  return (
    <>
      <label className="flex flex-col gap-1.5 text-[13.5px] font-semibold">
        Conseil écrit {voice ? "(facultatif)" : ""}
        <textarea
          name="text"
          required={!voice}
          minLength={voice ? 0 : 10}
          maxLength={MAX}
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ce que le producteur doit faire, quand et pourquoi. Pas de nom de produit : les traitements passent par le diagnostic."
          className="rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] font-normal outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
        />
        <span className="self-end text-[12px] font-normal text-muted">
          {text.length} / {MAX}
        </span>
      </label>

      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="text-[13.5px] font-semibold">
          Message vocal {text.trim().length >= 10 ? "(facultatif)" : ""}
        </p>
        <p className="text-[12.5px] text-muted">
          En wolof ou en français, {MAX_SECONDS / 60} minutes au plus : le
          producteur l&apos;écoute dans son app.
        </p>
        {voice ? (
          <>
            <input type="hidden" name="audio_data" value={voice.data} />
            <input type="hidden" name="audio_mime" value={voice.mime} />
            <input type="hidden" name="audio_seconds" value={voice.seconds} />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <audio controls src={voice.url} className="h-10 max-w-full">
                <track kind="captions" />
              </audio>
              <span className="text-[12.5px] text-muted">
                {clock(voice.seconds)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setVoice(null);
                  void start();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[13px] font-semibold hover:bg-canvas"
              >
                <RotateCcw className="size-3.5" aria-hidden /> Recommencer
              </button>
              <button
                type="button"
                onClick={() => setVoice(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-danger hover:bg-danger-bg"
              >
                <Trash2 className="size-3.5" aria-hidden /> Supprimer
              </button>
            </div>
          </>
        ) : recording ? (
          <div className="mt-2 flex items-center gap-3">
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
          </div>
        ) : supported ? (
          <button
            type="button"
            onClick={() => void start()}
            className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-canvas px-4 text-[13px] font-bold hover:bg-subtle"
          >
            <Mic className="size-4" aria-hidden /> Enregistrer un message vocal
          </button>
        ) : (
          <p className="mt-2 text-[12.5px] text-muted">
            Ce navigateur ne permet pas d&apos;enregistrer : utilisez Chrome,
            Edge ou Firefox.
          </p>
        )}
        {error ? (
          <p className="mt-2 text-[12.5px] text-danger">{error}</p>
        ) : null}
      </div>

      <div>
        <Button type="submit" disabled={pending || disabled || recording}>
          {pending ? "Envoi…" : "Envoyer le conseil"}
        </Button>
      </div>
    </>
  );
}
