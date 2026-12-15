"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { type AdviceState, sendAdvice } from "./actions";

const MAX = 600;

/** Lot 25D : titre et texte du conseil ; la coopérative et la culture sont choisies au-dessus. */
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
      <AdviceText />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || disabled}>
          {pending ? "Envoi…" : "Envoyer le conseil"}
        </Button>
        {state.status === "error" ? (
          <span className="text-[13px] text-danger">{state.message}</span>
        ) : state.status === "done" ? (
          <span className="text-[13px] font-semibold text-success">
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}

/** Texte du conseil et compteur ; remis à zéro avec le formulaire après l'envoi. */
function AdviceText() {
  const [text, setText] = useState("");
  return (
    <label className="flex flex-col gap-1.5 text-[13.5px] font-semibold">
      Conseil
      <textarea
        name="text"
        required
        minLength={10}
        maxLength={MAX}
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ce que le producteur doit faire, quand et pourquoi. Pas de nom de produit : les traitements passent par le diagnostic."
        className="rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] font-normal outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
      />
      <span className="self-end text-[12px] font-normal text-muted">
        {text.length} / {MAX}
      </span>
    </label>
  );
}
