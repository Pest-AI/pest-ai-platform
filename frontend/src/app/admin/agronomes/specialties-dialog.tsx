"use client";

import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import { type SpecialtyState, saveSpecialties } from "./actions";

export type Choice = { code: string; name: string };
export type Specialties = { title: string; crops: string[]; zones: string[] };

/** Cultures et zones suivies : elles filtrent la file de diagnostics et les notifications. */
export function SpecialtiesDialog({
  userId,
  name,
  value,
  crops,
  zones,
}: {
  userId: string;
  name: string;
  value: Specialties;
  crops: Choice[];
  zones: Choice[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SpecialtyState, FormData>(async (prev, form) => {
    const next = await saveSpecialties(prev, form);
    if (next.status === "done") setOpen(false);
    return next;
  }, { status: "idle" });
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Spécialités
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={name} description="Cultures et zones suivies : elles orientent sa file de diagnostics et ses alertes.">
        <form action={action}>
          <input type="hidden" name="user_id" value={userId} />
          <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            <div className="space-y-1.5">
              <Label htmlFor={`title-${userId}`}>Fonction</Label>
              <Input id={`title-${userId}`} name="title" defaultValue={value.title} placeholder="Ex. ingénieur agronome, phytopathologiste" />
            </div>
            <Group legend="Cultures" name="crops" options={crops} selected={value.crops} />
            <Group legend="Zones" name="zones" options={zones} selected={value.zones} />
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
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

function Group({ legend, name, options, selected }: { legend: string; name: string; options: Choice[]; selected: string[] }) {
  return (
    <fieldset>
      <legend className="text-[14px] font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.code}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-[13.5px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold"
          >
            <input type="checkbox" name={name} value={o.code} defaultChecked={selected.includes(o.code)} className="accent-forest" />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
