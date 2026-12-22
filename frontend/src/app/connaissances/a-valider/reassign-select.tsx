"use client";

import { useRef } from "react";

import { reassign } from "./actions";

/** Choisir à qui revient une fiche ; « Par culture » revient à la répartition automatique. */
export function ReassignSelect({
  kind,
  id,
  current,
  agronomists,
}: {
  kind: string;
  id: string;
  current: string;
  agronomists: { id: string; name: string }[];
}) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={reassign}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`reassign-${id}`}>
        Réattribuer
      </label>
      <select
        id={`reassign-${id}`}
        name="agronomist"
        defaultValue={current}
        onChange={() => form.current?.requestSubmit()}
        className="h-9 max-w-[13rem] rounded-full border border-line-strong bg-canvas px-3 text-[13px] font-semibold text-forest"
      >
        <option value="">Par culture</option>
        {agronomists.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </form>
  );
}
