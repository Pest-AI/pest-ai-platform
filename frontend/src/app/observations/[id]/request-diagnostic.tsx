"use client";

import { Leaf } from "lucide-react";
import { useActionState } from "react";

import { type FormState, requestDiagnostic } from "../../diagnostics/actions";

const INITIAL: FormState = { status: "idle" };

export function RequestDiagnostic({ observation }: { observation: string }) {
  const [state, action, pending] = useActionState(requestDiagnostic, INITIAL);
  if (state.status === "done") {
    return <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2.5 text-[13.5px] font-semibold text-forest">{state.message}</p>;
  }
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="observation" value={observation} />
      <label className="block">
        <span className="text-[13px] font-semibold text-muted">Une précision pour l&apos;agronome (facultatif)</span>
        <textarea name="question" rows={2} maxLength={2000} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none" />
      </label>
      {state.status === "error" ? (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] font-semibold text-danger">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 text-[14.5px] font-bold text-deep transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        <Leaf className="size-4" aria-hidden /> {pending ? "Envoi…" : "Demander un diagnostic"}
      </button>
    </form>
  );
}
