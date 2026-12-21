"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";

import { Alert } from "@/components/ui/alert";
import { STAGES, type StageKey } from "@/lib/prospects";
import { cn } from "@/lib/utils";

import { moveStage } from "../actions";

/** Parcours de la coopérative : cliquer une étape l'y place. « Pas intéressée » est à part. */
export function StageStepper({
  id,
  stage,
  hasOrganization,
}: {
  id: string;
  stage: StageKey;
  hasOrganization: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const path = STAGES.filter((s) => s.key !== "declined");
  const index = path.findIndex((s) => s.key === stage);
  const declined = stage === "declined";

  function go(next: StageKey) {
    if (next === stage || pending) return;
    if (next === "opened" && !hasOrganization) {
      setError("Utilisez « Ouvrir sur PEST AI » : la fiche passera à cette étape quand l'organisation sera créée.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await moveStage(id, next);
      if (r.status === "error") setError(r.message ?? "Le changement n'a pas été enregistré.");
    });
  }

  return (
    <div className="rounded-2xl bg-canvas p-3 shadow-card sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <ol className={cn("grid flex-1 grid-cols-2 gap-2 sm:grid-cols-5", pending && "opacity-60")} aria-label="Étapes de la prospection">
          {path.map((s, i) => {
            const done = !declined && i < index;
            const current = !declined && i === index;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => go(s.key)}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex h-full w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                    current && "border-forest bg-forest text-white",
                    done && "border-brand-100 bg-brand-50 text-forest hover:border-forest/40",
                    !current && !done && "border-line text-muted hover:border-line-strong hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                      current ? "bg-gold text-deep" : done ? "bg-forest text-white" : "bg-subtle text-muted",
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className="text-[13px] leading-4 font-semibold">{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => go(declined ? "contacted" : "declined")}
          className={cn(
            "h-11 shrink-0 rounded-xl border px-4 text-[13px] font-semibold transition-colors",
            declined
              ? "border-danger/30 bg-danger-bg text-danger"
              : "border-line text-muted hover:border-danger/30 hover:text-danger",
          )}
        >
          {declined ? "Pas intéressée · reprendre le suivi" : "Pas intéressée"}
        </button>
      </div>
      {error ? (
        <Alert tone="danger" className="mt-3">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
