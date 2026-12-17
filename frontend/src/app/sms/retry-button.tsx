"use client";

import { RotateCw } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { retrySms, type RetryState } from "./actions";

export function RetryButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState<RetryState, FormData>(retrySms, {
    status: "idle",
  });
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {state.status === "error" ? <span role="alert">{state.message}</span> : null}
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        <RotateCw className="size-3.5" aria-hidden />
        {pending ? "Envoi…" : "Renvoyer"}
      </Button>
    </form>
  );
}
