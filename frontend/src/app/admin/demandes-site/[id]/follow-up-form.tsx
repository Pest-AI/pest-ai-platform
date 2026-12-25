"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { STATUSES } from "@/lib/website-requests";

import { type ActionState, saveFollowUp } from "../actions";

const field =
  "mt-1 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/** Statut de la demande et note interne (non vue par la personne). */
export function FollowUpForm({
  id,
  status,
  note,
}: {
  id: string;
  status: string;
  note: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    saveFollowUp,
    { status: "idle" },
  );
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">Statut</span>
        <select name="status" defaultValue={status} className={`${field} h-10`}>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">
          Note interne
        </span>
        <textarea
          name="internal_note"
          defaultValue={note}
          maxLength={4000}
          rows={5}
          placeholder="Appel fixé, démo prévue le…, devis envoyé…"
          className={`${field} py-2`}
        />
      </label>
      <Button
        type="submit"
        variant="secondary"
        className="w-full"
        disabled={pending}
      >
        {pending ? "Enregistrement…" : "Enregistrer le suivi"}
      </Button>
      {state.status === "error" ? (
        <Alert tone="danger">{state.message}</Alert>
      ) : null}
      {state.status === "done" ? (
        <p
          role="status"
          className="text-center text-[13px] font-semibold text-success"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
