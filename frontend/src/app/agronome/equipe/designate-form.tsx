"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { type DesignateState, designate } from "./actions";

/** Choisir l'agronome référent d'une coopérative : il reçoit une invitation à accepter. */
export function DesignateForm({
  organization,
  agronomists,
}: {
  organization: string;
  agronomists: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<DesignateState, FormData>(
    designate,
    { status: "idle" },
  );
  if (state.status === "done")
    return (
      <span className="text-[13px] font-semibold text-success">
        {state.message}
      </span>
    );
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="organization" value={organization} />
      <label className="sr-only" htmlFor={`agro-${organization}`}>
        Agronome référent
      </label>
      <select
        id={`agro-${organization}`}
        name="agronomist"
        required
        defaultValue=""
        className="h-9 rounded-full border border-line-strong bg-canvas px-3 text-[13px]"
      >
        <option value="" disabled>
          Choisir un agronome
        </option>
        {agronomists.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Envoi…" : "Inviter"}
      </Button>
      {state.status === "error" ? (
        <span className="text-[12.5px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}
