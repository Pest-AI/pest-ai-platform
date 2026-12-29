"use client";

import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import { type SiteState, renameParcel } from "./actions";

/** Changer le nom local de la parcelle ; l'AgroID, lui, ne change jamais. */
export function RenameDialog({
  parcelId,
  current,
  workspace,
}: {
  parcelId: string;
  current: string;
  /** Console PEST AI : espace de la coopérative (ADR-0011). */
  workspace?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SiteState, FormData>(
    async (prev, form) => {
      const result = await renameParcel(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        Modifier le nom
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nom de la parcelle"
        description="Le nom aide à reconnaître la parcelle. Son AgroID ne change pas."
      >
        <form action={action}>
          <input type="hidden" name="parcel_id" value={parcelId} />
          {workspace ? <input type="hidden" name="workspace" value={workspace} /> : null}
          <div className="space-y-3 px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            <div className="space-y-1">
              <Label htmlFor="parcel-local-name">Nom local</Label>
              <Input
                id="parcel-local-name"
                name="local_name"
                defaultValue={current}
                maxLength={150}
                placeholder="ex. Champ du marigot"
                autoFocus
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
