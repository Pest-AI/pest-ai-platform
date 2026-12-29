"use client";

import { Check, LoaderCircle, Undo2 } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { todayIso } from "@/lib/agriculture";

import {
  type StepFormState,
  checkStep,
  chooseItinerary,
} from "./itinerary-actions";

const IDLE: StepFormState = { status: "idle" };

/** Cocher une étape : faite (date, aujourd'hui par défaut) ou pas faite, avec une remarque. */
export function CheckStepButton({
  cycleId,
  stepId,
  title,
}: {
  cycleId: string;
  stepId: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<"done" | "skipped">("done");
  const [state, action, pending] = useActionState(
    async (prev: StepFormState, form: FormData) => {
      const result = await checkStep(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    IDLE,
  );
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
        aria-label={`Cocher : ${title}`}
      >
        <Check aria-hidden />
        Cocher
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description="Étape de l'itinéraire technique du cycle."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="cycle_id" value={cycleId} />
          <input type="hidden" name="step" value={stepId} />
          <input type="hidden" name="status" value={choice} />
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div
            className="grid grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Résultat"
          >
            {(
              [
                ["done", "Fait"],
                ["skipped", "Pas fait"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={choice === code}
                onClick={() => setChoice(code)}
                className={`h-11 rounded-lg border text-[14px] font-semibold ${choice === code ? "border-brand-800 bg-brand-50 text-brand-800" : "border-line"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {choice === "done" ? (
            <div className="space-y-1.5">
              <Label htmlFor={`d-${stepId}`}>Fait le</Label>
              <Input
                id={`d-${stepId}`}
                type="date"
                name="done_on"
                defaultValue={todayIso()}
                max={todayIso()}
                required
              />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor={`r-${stepId}`}>Remarque (facultatif)</Label>
            <Input
              id={`r-${stepId}`}
              name="note"
              maxLength={500}
              placeholder={
                choice === "skipped" ? "Pourquoi l'étape n'a pas été faite" : ""
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : null}
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function UndoStepButton({
  cycleId,
  stepId,
  title,
}: {
  cycleId: string;
  stepId: string;
  title: string;
}) {
  const [state, action, pending] = useActionState(checkStep, IDLE);
  return (
    <form action={action} className="inline-flex flex-col items-end">
      <input type="hidden" name="cycle_id" value={cycleId} />
      <input type="hidden" name="step" value={stepId} />
      <input type="hidden" name="status" value="undone" />
      <Button
        type="submit"
        size="sm"
        variant="ghost"
        disabled={pending}
        aria-label={`Annuler la saisie : ${title}`}
        onClick={(e) => {
          if (
            !window.confirm(
              "Annuler cette saisie ? Elle reste dans l'historique.",
            )
          )
            e.preventDefault();
        }}
      >
        <Undo2 aria-hidden />
        Annuler
      </Button>
      {state.status === "error" ? (
        <span className="text-[12px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}

export function ChooseItinerary({
  cycleId,
  current,
  choices,
  workspace,
  parcelId,
}: {
  cycleId: string;
  current: string;
  choices: { id: string; label: string }[];
  /** Console PEST AI : espace de la coopérative et parcelle à rafraîchir (ADR-0011). */
  workspace?: string;
  parcelId?: string;
}) {
  const [state, action, pending] = useActionState(chooseItinerary, IDLE);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="cycle_id" value={cycleId} />
      {workspace ? <input type="hidden" name="workspace" value={workspace} /> : null}
      {parcelId ? <input type="hidden" name="parcel_id" value={parcelId} /> : null}
      <label htmlFor="itinerary-choice" className="text-[13px] text-muted">
        Itinéraire suivi
      </label>
      <select
        id="itinerary-choice"
        name="itinerary"
        defaultValue={current}
        className="h-9 rounded-lg border border-field bg-canvas px-2 text-[13.5px]"
      >
        {choices.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Choisir
      </Button>
      {state.status === "error" ? (
        <span className="text-[12.5px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}
