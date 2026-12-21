"use client";

import { MessageSquareText, PhoneCall, Presentation, Route } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { type ActionState, recordActivity } from "../actions";

const KINDS = [
  { key: "call", label: "Appel", icon: PhoneCall, placeholder: "Ce qui s'est dit au téléphone, la suite convenue…" },
  { key: "visit", label: "Visite", icon: Route, placeholder: "Qui vous avez rencontré, ce que vous avez vu…" },
  { key: "meeting", label: "Réunion", icon: Presentation, placeholder: "Démonstration, réunion avec le bureau…" },
  { key: "note", label: "Note", icon: MessageSquareText, placeholder: "Information utile pour l'équipe…" },
] as const;

export function ActivityForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(recordActivity, { status: "idle" });
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("call");
  const form = useRef<HTMLFormElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (state.status === "done") form.current?.reset();
  }, [state]);

  const current = KINDS.find((k) => k.key === kind) ?? KINDS[0];
  return (
    <form ref={form} action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type d'échange">
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            role="radio"
            aria-checked={kind === k.key}
            onClick={() => setKind(k.key)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors",
              kind === k.key ? "border-forest bg-forest text-white" : "border-line text-ink hover:border-line-strong",
            )}
          >
            <k.icon className="size-4" aria-hidden />
            {k.label}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="sr-only">Compte rendu</span>
        <textarea
          name="body"
          required
          rows={3}
          placeholder={current.placeholder}
          className="w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] leading-[21px] placeholder:text-muted focus:border-brand-600 focus:outline-none"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13px] text-muted">
          Le
          <input
            type="date"
            name="date"
            defaultValue={today}
            max={today}
            className="h-9 rounded-lg border border-line bg-surface px-2 text-[13px] text-ink focus:border-leaf focus:outline-none"
          />
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : `Noter ${kind === "note" ? "la note" : kind === "call" ? "l'appel" : kind === "visit" ? "la visite" : "la réunion"}`}
        </Button>
      </div>
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === "done" ? (
        <p role="status" className="text-[13px] font-semibold text-success">
          {state.message} Une fiche « À contacter » passe à « Contactée ».
        </p>
      ) : null}
    </form>
  );
}
