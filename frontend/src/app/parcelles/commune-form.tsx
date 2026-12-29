"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { type SiteState, setCommune } from "./actions";

export type CommuneOption = {
  code: string;
  name: string;
  department: string;
  sector_label: string;
};

/** Choix de la commune de la parcelle, par département (référentiel officiel). */
export function CommuneForm({
  parcelId,
  current,
  communes,
  workspace,
}: {
  parcelId: string;
  current: string;
  communes: CommuneOption[];
  /** Console PEST AI : espace de la coopérative (ADR-0011). */
  workspace?: string;
}) {
  const [state, action, pending] = useActionState<SiteState, FormData>(
    setCommune,
    { status: "idle" },
  );
  const departments = [...new Set(communes.map((c) => c.department))];
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="parcel_id" value={parcelId} />
      {workspace ? <input type="hidden" name="workspace" value={workspace} /> : null}
      <label htmlFor="commune" className="sr-only">
        Commune
      </label>
      <select
        id="commune"
        name="commune"
        defaultValue={current}
        className="h-10 min-w-0 flex-1 rounded-lg border border-field bg-canvas px-3 text-[14px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none"
      >
        <option value="">Non renseignée</option>
        {departments.map((d) => (
          <optgroup key={d} label={`Département de ${d}`}>
            {communes
              .filter((c) => c.department === d)
              .map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
        Enregistrer
      </Button>
      {state.status === "error" ? (
        <p className="w-full text-[12.5px] text-danger">{state.message}</p>
      ) : null}
      {state.status === "done" ? (
        <p className="w-full text-[12.5px] text-success">
          Commune enregistrée.
        </p>
      ) : null}
    </form>
  );
}
