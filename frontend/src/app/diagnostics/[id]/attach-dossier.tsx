"use client";

import { useActionState } from "react";

import { type FormState, attachToDossier } from "../../recherche/actions";

export function AttachDossier({ diagnostic, dossiers }: { diagnostic: string; dossiers: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(attachToDossier, { status: "idle" });
  if (!dossiers.length) return <p className="mt-2 text-[13.5px] text-muted">Aucun dossier ouvert : créez-en un dans Recherche.</p>;
  return (
    <form action={action} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="diagnostic" value={diagnostic} />
      <select name="dossier" required defaultValue="" className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[14px]">
        <option value="" disabled>
          Choisir un dossier…
        </option>
        {dossiers.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="h-10 rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface disabled:opacity-60">
        Rattacher
      </button>
      {state.message ? (
        <p role="status" className={state.status === "error" ? "w-full text-[13.5px] font-semibold text-danger" : "w-full text-[13.5px] font-semibold text-forest"}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
