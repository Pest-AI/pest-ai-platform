"use client";

import { useActionState } from "react";

import {
  reviewSoil,
  type SoilReviewState,
} from "@/app/parcelles/[id]/soil-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Validation ou correction du bilan par l'agronome (lot 16b). */
export function SoilReviewForm({
  parcelId,
  basis,
}: {
  parcelId: string;
  basis: string;
}) {
  const [state, action, pending] = useActionState<SoilReviewState, FormData>(
    reviewSoil,
    { status: "idle" },
  );
  return (
    <form action={action} className="mt-4 space-y-2 border-t border-line pt-4">
      <input type="hidden" name="parcel" value={parcelId} />
      <input type="hidden" name="basis" value={basis} />
      <p className="text-[13.5px] font-semibold">Revue de l&apos;agronome</p>
      <p className="text-[12.5px] text-muted">
        Le producteur ne voit ce bilan dans ses conseils qu&apos;une fois validé
        ou corrigé. Une consigne écrite ici est lue par l&apos;agent et le
        producteur.
      </p>
      <Input
        name="note"
        aria-label="Consigne de l'agronome"
        placeholder="Consigne (obligatoire pour une correction)"
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="decision"
          value="validated"
          size="sm"
          disabled={pending}
        >
          Valider le bilan
        </Button>
        <Button
          type="submit"
          name="decision"
          value="corrected"
          size="sm"
          variant="secondary"
          disabled={pending}
        >
          Corriger avec la consigne
        </Button>
      </div>
      {state.status === "error" ? (
        <p className="text-[12.5px] text-danger" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
