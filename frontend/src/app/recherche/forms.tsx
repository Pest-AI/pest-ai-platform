"use client";

import { useActionState } from "react";

import { type FormState, addNote, openDossier, proposeCase, updateDossier } from "./actions";

const FIELD = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none";
export type Choice = { code: string; name: string };

function Feedback({ state }: { state: FormState }) {
  if (state.status === "error") return <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] font-semibold text-danger">{state.message}</p>;
  if (state.status === "done" && state.message) return <p role="status" className="rounded-xl bg-brand-50 px-3 py-2 text-[13.5px] font-semibold text-forest">{state.message}</p>;
  return null;
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button type="submit" disabled={pending} className="inline-flex h-10 items-center justify-center rounded-xl bg-deep px-4 text-[14px] font-bold text-white hover:bg-forest disabled:opacity-60">
      {pending ? "Envoi…" : label}
    </button>
  );
}

export function ProposeCaseForm({ crops, zones }: { crops: Choice[]; zones: Choice[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(proposeCase, { status: "idle" });
  return (
    <form action={action} className="space-y-3" key={state.status === "done" ? state.message : "case"}>
      <input name="title" required maxLength={160} placeholder="Ex. taches orangées sur oignon à Mboro" className={FIELD} />
      <div className="grid gap-2 sm:grid-cols-2">
        <select name="crop" className={FIELD} defaultValue="">
          <option value="">Culture…</option>
          {crops.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="zone" className={FIELD} defaultValue="">
          <option value="">Zone…</option>
          {zones.map((z) => (
            <option key={z.code} value={z.code}>
              {z.name}
            </option>
          ))}
        </select>
      </div>
      <textarea name="description" required rows={4} placeholder="Ce que vous avez vu, où, depuis quand ; en quoi c'est différent de la base." className={FIELD} />
      <Feedback state={state} />
      <Submit pending={pending} label="Proposer le cas" />
    </form>
  );
}

export function OpenDossierForm({ crops, zones }: { crops: Choice[]; zones: Choice[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(openDossier, { status: "idle" });
  return (
    <form action={action} className="space-y-3">
      <input name="title" required maxLength={160} placeholder="Ex. Tuta absoluta dans les Niayes" className={FIELD} />
      <textarea name="question" required rows={3} placeholder="La question de recherche : ce qu'on veut comprendre ou mesurer." className={FIELD} />
      <Checks legend="Cultures" name="crops" options={crops} />
      <Checks legend="Zones" name="zones" options={zones} />
      <Feedback state={state} />
      <Submit pending={pending} label="Ouvrir le dossier" />
    </form>
  );
}

function Checks({ legend, name, options }: { legend: string; name: string; options: Choice[] }) {
  return (
    <fieldset>
      <legend className="text-[13px] font-bold text-muted">{legend}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.code} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 text-[13px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold">
            <input type="checkbox" name={name} value={o.code} className="accent-forest" />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addNote, { status: "idle" });
  return (
    <form action={action} className="space-y-2" key={state.status === "done" ? state.message : "note"}>
      <input type="hidden" name="id" value={id} />
      <textarea name="body" required rows={3} placeholder="Observation, résultat d'essai, lecture… datée automatiquement." className={FIELD} />
      <input name="source" maxLength={300} placeholder="Source ou référence (facultatif)" className={FIELD} />
      <Feedback state={state} />
      <Submit pending={pending} label="Ajouter au journal" />
    </form>
  );
}

export function DossierStatusForm({ id, status, summary, statuses }: { id: string; status: string; summary: string; statuses: [string, string][] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateDossier, { status: "idle" });
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <select name="status" defaultValue={status} className={FIELD}>
        {statuses.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <textarea name="summary" defaultValue={summary} rows={6} placeholder="Synthèse à jour : ce qu'on sait, ce qui reste à établir." className={FIELD} />
      <Feedback state={state} />
      <Submit pending={pending} label="Enregistrer" />
    </form>
  );
}
