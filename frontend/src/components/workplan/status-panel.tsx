"use client";

import { CircleCheck, Play, RotateCcw } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Task } from "@/lib/workplan";

import { type FormState, setTaskStatus } from "@/lib/workplan-actions";

/** Faire avancer la tâche : commencer, terminer avec un compte rendu, rouvrir. */
export function StatusPanel({ task, mine, base }: { task: Task; mine: boolean; base: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setTaskStatus, { status: "idle" });
  const [finishing, setFinishing] = useState(false);

  if (task.status === "done") {
    return (
      <form action={action} className="space-y-3">
        <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="base" value={base} />
        <input type="hidden" name="status" value="in_progress" />
        <p className="flex items-center gap-2 text-[14px] font-semibold text-success">
          <CircleCheck className="size-5" aria-hidden />
          Tâche terminée
        </p>
        {task.outcome ? <p className="rounded-xl bg-surface px-3.5 py-2.5 text-[14px] whitespace-pre-line">{task.outcome}</p> : null}
        <Button type="submit" variant="secondary" className="w-full" disabled={pending}>
          <RotateCcw aria-hidden />
          Rouvrir
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {task.status === "todo" ? (
        <form action={action}>
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="base" value={base} />
          <input type="hidden" name="status" value="in_progress" />
          <Button type="submit" className="w-full" disabled={pending}>
            <Play aria-hidden />
            {mine ? "Je commence" : "Marquer en cours"}
          </Button>
        </form>
      ) : null}
      {finishing ? (
        <form action={action} className="space-y-3">
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="base" value={base} />
          <input type="hidden" name="status" value="done" />
          <label className="block">
            <span className="text-[13px] font-semibold">Compte rendu</span>
            <textarea
              name="outcome"
              rows={4}
              autoFocus
              placeholder="Ce qui a été fait, ce qui reste à voir…"
              className="mt-1.5 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-[14px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <Button type="submit" variant="gold" className="w-full" disabled={pending}>
            {pending ? "Enregistrement…" : "Terminer la tâche"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setFinishing(false)}>
            Annuler
          </Button>
        </form>
      ) : (
        <Button type="button" variant={task.status === "in_progress" ? "gold" : "secondary"} className="w-full" onClick={() => setFinishing(true)}>
          <CircleCheck aria-hidden />
          Terminer
        </Button>
      )}
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
    </div>
  );
}
