"use client";

import { useActionState } from "react";

import { type FormState, publishAlert } from "./actions";

const FIELD = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none";
export type Choice = { code: string; name: string };

export function AlertForm({ zones, crops, defaultUntil }: { zones: Choice[]; crops: Choice[]; defaultUntil: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(publishAlert, { status: "idle" });
  return (
    <form action={action} className="space-y-3" key={state.status === "done" ? state.message : "alert"}>
      <div className="grid gap-2 sm:grid-cols-2">
        <select name="zone" required className={FIELD} defaultValue="">
          <option value="" disabled>
            Zone…
          </option>
          {zones.map((z) => (
            <option key={z.code} value={z.code}>
              {z.name}
            </option>
          ))}
        </select>
        <select name="crop" className={FIELD} defaultValue="">
          <option value="">Toutes cultures</option>
          {crops.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <select name="level" className={FIELD} defaultValue="warning">
          <option value="info">Information</option>
          <option value="warning">Vigilance</option>
          <option value="danger">Alerte</option>
        </select>
        <label className="flex items-center gap-2 text-[13px] text-muted">
          Jusqu&apos;au
          <input type="date" name="valid_until" required defaultValue={defaultUntil} className={FIELD} />
        </label>
      </div>
      <input name="title" required maxLength={160} placeholder="Ex. risque de mildiou après les pluies" className={FIELD} />
      <textarea name="message" required rows={4} placeholder="Quoi surveiller, quoi faire, en phrases courtes : il sera lu sur le terrain." className={FIELD} />
      {state.status === "error" ? <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-[13.5px] font-semibold text-danger">{state.message}</p> : null}
      {state.status === "done" ? <p role="status" className="rounded-xl bg-brand-50 px-3 py-2 text-[13.5px] font-semibold text-forest">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-gold px-4 text-[14px] font-bold text-deep hover:opacity-90 disabled:opacity-60">
        {pending ? "Publication…" : "Publier l'alerte"}
      </button>
    </form>
  );
}
