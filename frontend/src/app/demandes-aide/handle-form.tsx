"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { type HandleState, handleHelp } from "./actions";

export function HandleForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<HandleState, FormData>(
    handleHelp,
    {
      status: "idle",
    },
  );
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Input
        name="reply"
        aria-label="Réponse au producteur"
        placeholder="Réponse lue par le producteur (facultatif)"
        maxLength={2000}
        className="min-w-0 flex-1"
      />
      <Button type="submit" size="sm" disabled={pending}>
        Marquer traitée
      </Button>
      {state.status === "error" ? (
        <span className="w-full text-[12.5px] text-danger">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
