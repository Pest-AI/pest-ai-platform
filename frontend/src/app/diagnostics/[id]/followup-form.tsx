"use client";

import { useActionState } from "react";

import { FOLLOWUP_OUTCOMES } from "@/lib/diagnostics";

import { type FormState, recordFollowup } from "../actions";

/** Suivi à 7 jours : l'agronome note si le traitement a marché (après échange avec l'agent). */
export function FollowupForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(recordFollowup, { status: "idle" });
  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="text-[14px] font-bold">Le traitement a-t-il marché ?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {FOLLOWUP_OUTCOMES.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-[14px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold">
              <input type="radio" name="outcome" value={value} className="accent-forest" required />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <textarea name="note" rows={2} maxLength={4000} placeholder="Ce qu'a dit l'agent ou le producteur (facultatif)" className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none" />
      {state.status === "error" ? (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] font-semibold text-danger">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-deep px-4 text-[14px] font-bold text-white hover:bg-forest disabled:opacity-60">
        {pending ? "Enregistrement…" : "Enregistrer le suivi"}
      </button>
    </form>
  );
}
