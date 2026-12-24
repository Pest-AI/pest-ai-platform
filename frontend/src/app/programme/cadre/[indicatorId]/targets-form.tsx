"use client";

import { Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";

import { saveTargets, type TargetsState } from "./actions";

const FIELD =
  "h-10 rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

/** Cible et jalons d'un indicateur, ajustables par l'organisation porteuse. */
export function TargetsForm({
  programId,
  indicatorId,
  unit,
  target,
  milestones,
}: {
  programId: string;
  indicatorId: string;
  unit: string;
  target: string | null;
  milestones: { due_date: string; value: string }[];
}) {
  const [state, action, pending] = useActionState<TargetsState, FormData>(
    saveTargets,
    { status: "idle" },
  );
  const [rows, setRows] = useState(
    milestones.length ? milestones : [{ due_date: "", value: "" }],
  );
  const set = (i: number, key: "due_date" | "value", v: string) =>
    setRows((all) => all.map((x, j) => (j === i ? { ...x, [key]: v } : x)));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="program_id" value={programId} />
      <input type="hidden" name="indicator_id" value={indicatorId} />
      <label className="block">
        <span className="text-[13px] font-semibold">Cible ({unit})</span>
        <input
          name="target_value"
          inputMode="decimal"
          defaultValue={target ?? ""}
          className={`${FIELD} mt-1 block w-40`}
        />
      </label>
      <div>
        <p className="text-[13px] font-semibold">Jalons</p>
        <div className="mt-1 space-y-2">
          {rows.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input
                name="milestone_date"
                type="date"
                aria-label={`Date du jalon ${i + 1}`}
                value={m.due_date}
                onChange={(e) => set(i, "due_date", e.target.value)}
                className={`${FIELD} w-44`}
              />
              <input
                name="milestone_value"
                inputMode="decimal"
                aria-label={`Valeur du jalon ${i + 1}`}
                placeholder={unit}
                value={m.value}
                onChange={(e) => set(i, "value", e.target.value)}
                className={`${FIELD} w-32`}
              />
              {rows.length > 1 ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`Retirer le jalon ${i + 1}`}
                  onClick={() =>
                    setRows((all) => all.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 aria-hidden />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
        {rows.length < 10 ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mt-1"
            onClick={() =>
              setRows((all) => [...all, { due_date: "", value: "" }])
            }
          >
            <Plus aria-hidden /> Ajouter un jalon
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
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
      </div>
      <p className="text-[12.5px] text-muted">
        La valeur de départ, la fréquence et la méthode sont fixées par PEST AI.
      </p>
    </form>
  );
}
