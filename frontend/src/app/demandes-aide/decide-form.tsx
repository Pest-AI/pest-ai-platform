"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { type HandleState, decideDeclaration } from "./actions";

/** Confirmer ou refuser une récolte ou une étape déclarée par le producteur (lot 20E). */
export function DecideForm({
  id,
  harvestKg,
}: {
  id: string;
  harvestKg?: string | null;
}) {
  const [state, action, pending] = useActionState<HandleState, FormData>(
    decideDeclaration,
    { status: "idle" },
  );
  const [refusing, setRefusing] = useState(false);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {refusing ? (
        <>
          <input type="hidden" name="decision" value="reject" />
          <Input
            name="note"
            aria-label="Raison du refus"
            placeholder="Pourquoi ? (lu par le producteur)"
            maxLength={500}
            required
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={pending}
          >
            Envoyer le refus
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setRefusing(false)}
          >
            Annuler
          </Button>
        </>
      ) : (
        <>
          <input type="hidden" name="decision" value="confirm" />
          {harvestKg != null ? (
            <label className="flex items-center gap-2 text-[13.5px] font-semibold">
              Quantité retenue (kg)
              <Input
                name="quantity_kg"
                inputMode="numeric"
                defaultValue={String(Math.round(Number(harvestKg)))}
                className="w-28"
              />
            </label>
          ) : null}
          <Button type="submit" size="sm" disabled={pending}>
            Confirmer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setRefusing(true)}
          >
            Refuser
          </Button>
        </>
      )}
      {state.status === "error" ? (
        <span className="w-full text-[12.5px] text-danger">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
