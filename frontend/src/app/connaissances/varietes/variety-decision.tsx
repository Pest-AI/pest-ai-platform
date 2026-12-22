"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { type VarietyState, decideVariety } from "./actions";

/** Valider, retirer ou remettre à confirmer (agronome principal ou console, lot 30B). */
export function VarietyDecision({
  id,
  decision,
  label,
  confirm,
}: {
  id: string;
  decision: "validate" | "retire" | "restore";
  label: string;
  confirm?: string;
}) {
  const [state, action, pending] = useActionState<VarietyState, FormData>(decideVariety, {
    status: "idle",
  });
  return (
    <form action={action} className="inline-flex flex-col items-end">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <Button
        type="submit"
        size="sm"
        variant={decision === "validate" ? "primary" : "ghost"}
        disabled={pending}
        onClick={(e) => {
          if (confirm && !window.confirm(confirm)) e.preventDefault();
        }}
      >
        {label}
      </Button>
      {state.status === "error" ? (
        <span className="max-w-[220px] text-right text-[12px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}
