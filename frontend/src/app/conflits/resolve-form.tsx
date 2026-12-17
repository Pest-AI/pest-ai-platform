"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { type ResolveState, resolveConflict } from "./actions";

export function ResolveForm({
  id,
  canApplyClient,
}: {
  id: string;
  canApplyClient: boolean;
}) {
  const [state, action, pending] = useActionState<ResolveState, FormData>(
    resolveConflict,
    { status: "idle" },
  );
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="id" value={id} />
      <Input
        name="note"
        aria-label="Remarque"
        placeholder="Remarque (facultatif) : ce qui a été vu avec l'agent"
        maxLength={1000}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="decision"
          value="keep_server"
          variant="secondary"
          size="sm"
          disabled={pending}
        >
          Garder la version du bureau
        </Button>
        {canApplyClient ? (
          <Button
            type="submit"
            name="decision"
            value="apply_client"
            size="sm"
            disabled={pending}
          >
            Appliquer la saisie terrain
          </Button>
        ) : null}
      </div>
      {state.status === "error" ? (
        <p className="text-[13px] text-danger" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
