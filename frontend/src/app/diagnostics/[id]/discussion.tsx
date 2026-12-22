"use client";

import { LoaderCircle, MessageSquareText, Send } from "lucide-react";
import { useActionState, useState } from "react";

import { Card } from "@/components/ui/card";
import { VoiceNote } from "@/components/voice-note";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/voice-recorder";

import { type TalkState, postMessage } from "./discussion-actions";

export type ThreadMessage = {
  id: string;
  author_name: string;
  mine: boolean;
  body: string;
  has_audio: boolean;
  audio_seconds: number | null;
  asks: string | null;
  created_at: string;
};
export type ThreadConsultation = {
  id: string;
  consultant_name: string;
  requested_by_name: string;
  answered: boolean;
  for_me: boolean;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });

/**
 * Lot 38 : discussion de l'équipe sur un diagnostic. Messages écrits ou notes vocales ; un
 * même formulaire écrit à tous ou demande l'avis d'un collègue. Interne à PEST AI.
 */
export function Discussion({
  id,
  messages,
  consultations,
  colleagues,
}: {
  id: string;
  messages: ThreadMessage[];
  consultations: ThreadConsultation[];
  colleagues: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<TalkState, FormData>(
    postMessage,
    {
      status: "idle",
    },
  );
  const waiting = consultations.filter((c) => !c.answered);
  const askedMe = consultations.find((c) => c.for_me);

  return (
    <Card id="discussion" className="scroll-mt-24 p-5">
      <h2 className="inline-flex items-center gap-2 text-[16px]">
        <MessageSquareText className="size-5 text-forest" aria-hidden />{" "}
        Discussion de l&apos;équipe
      </h2>
      <p className="mt-1 text-[13px] text-muted">
        Interne à l&apos;équipe agronomique PEST AI : jamais montrée à la
        coopérative ni au producteur.
      </p>

      {askedMe ? (
        <p className="mt-3 rounded-xl bg-gold/15 px-4 py-3 text-[14px]">
          <span className="font-bold">{askedMe.requested_by_name}</span> vous
          demande votre avis. Votre réponse ci-dessous le lui signale.
        </p>
      ) : null}
      {waiting.length && !askedMe ? (
        <p className="mt-3 text-[13px] text-muted">
          Avis attendu de {waiting.map((c) => c.consultant_name).join(", ")}.
        </p>
      ) : null}

      {messages.length ? (
        <ol className="mt-4 space-y-3" aria-label="Messages">
          {messages.map((m) => (
            <li
              key={m.id}
              className={cn(
                "rounded-xl px-4 py-3",
                m.mine
                  ? "ml-6 bg-brand-50"
                  : "mr-6 border border-line bg-canvas",
              )}
            >
              <p className="text-[12.5px] text-muted">
                <span className="font-bold text-ink">
                  {m.mine ? "Vous" : m.author_name}
                </span>{" "}
                · {when(m.created_at)}
                {m.asks ? ` · avis demandé à ${m.asks}` : ""}
              </p>
              {m.body ? (
                <p className="mt-1 text-[14.5px] leading-6 whitespace-pre-line">
                  {m.body}
                </p>
              ) : null}
              {m.has_audio ? (
                <div className="mt-2 flex items-center gap-2">
                  <audio
                    controls
                    preload="none"
                    src={`/diagnostics/${id}/discussion/${m.id}/audio`}
                    className="h-10 max-w-full"
                  >
                    <track kind="captions" />
                  </audio>
                  {m.audio_seconds ? (
                    <span className="text-[12.5px] text-muted">
                      {clock(m.audio_seconds)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-[14px] text-muted">
          Aucun message. Écrivez une remarque ou demandez l&apos;avis d&apos;un
          collègue.
        </p>
      )}

      <Composer
        key={state.round ?? 0}
        id={id}
        colleagues={colleagues}
        action={action}
        pending={pending}
        state={state}
      />
    </Card>
  );
}

/** Formulaire de la discussion ; repart à zéro (destinataire, texte, note) après chaque envoi. */
function Composer({
  id,
  colleagues,
  action,
  pending,
  state,
}: {
  id: string;
  colleagues: { id: string; name: string }[];
  action: (form: FormData) => void;
  pending: boolean;
  state: TalkState;
}) {
  const [consultant, setConsultant] = useState("");
  const [hasVoice, setHasVoice] = useState(false);
  return (
    <form action={action} className="mt-5 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="id" value={id} />
      <label className="block text-[13.5px] font-semibold">
        Envoyer à
        <select
          name="consultant"
          value={consultant}
          onChange={(e) => setConsultant(e.target.value)}
          className="mt-1.5 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] font-normal"
        >
          <option value="">Toute la discussion</option>
          {colleagues.map((c) => (
            <option key={c.id} value={c.id}>
              Demander l&apos;avis de {c.name}
            </option>
          ))}
        </select>
      </label>
      <textarea
        name="body"
        rows={3}
        maxLength={4000}
        required={!hasVoice}
        placeholder={
          consultant
            ? "Votre question : ce que vous hésitez à trancher, ce qu'il faut regarder sur les photos…"
            : "Votre message à l'équipe"
        }
        aria-label="Message"
        className="w-full rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <VoiceNote onChange={setHasVoice} />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-forest px-4 text-[14px] font-bold text-white hover:bg-brand-800 disabled:opacity-60"
        >
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
          {consultant ? "Demander l'avis" : "Envoyer"}
        </button>
      </div>
      {state.status === "error" ? (
        <p className="text-[13px] text-danger">{state.message}</p>
      ) : state.status === "done" ? (
        <p className="text-[13px] font-semibold text-success">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
