"use client";

import { Lock } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { closeWithFinalReport, type FrameworkState } from "../actions";

/** Lot 43E : confirmation explicite avant la clôture définitive. */
export function CloseForm({
  organization,
  program,
  blocked,
}: {
  organization: string;
  program: string;
  blocked: boolean;
}) {
  const [state, action, pending] = useActionState<FrameworkState, FormData>(
    closeWithFinalReport,
    { status: "idle" },
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="organization_id" value={organization} />
      <input type="hidden" name="program_id" value={program} />
      <label className="flex items-start gap-2 text-[14px]">
        <input
          type="checkbox"
          name="confirm"
          disabled={blocked}
          className="mt-0.5 size-4 accent-forest"
        />
        <span>
          Je comprends que la clôture est définitive : le rapport final est
          figé, toutes les valeurs sont verrouillées et plus rien ne se modifie.
        </span>
      </label>
      <Button type="submit" variant="danger" disabled={blocked || pending}>
        <Lock aria-hidden /> {pending ? "Clôture…" : "Clôturer le programme"}
      </Button>
      {state.status !== "idle" ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error"
              ? "rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] text-danger"
              : "text-[13.5px] font-semibold text-success"
          }
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
