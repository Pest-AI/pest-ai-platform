"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VARIETY_CROPS } from "@/lib/varieties";

import { type VarietyState, saveVariety } from "./actions";

const field =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

export type VarietyValue = {
  id: string;
  crop: string;
  name: string;
  code: string;
  cycle_days_min: number | null;
  cycle_days_max: number | null;
  traits: string;
  source: string;
  source_url: string;
  status: string;
};

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-forest text-[13px] font-bold text-white">
        {n}
      </span>
      <div>
        <h2 className="text-[15.5px] font-semibold">{title}</h2>
        <p className="text-[13.5px] text-muted">{text}</p>
      </div>
    </div>
  );
}

/** Page entière « Proposer une variété » ou « Modifier la variété » (pas de fenêtre surgissante). */
export function VarietyForm({ value, crop }: { value?: VarietyValue; crop?: string }) {
  const [state, action, pending] = useActionState<VarietyState, FormData>(saveVariety, {
    status: "idle",
  });
  const back = `/connaissances/varietes?culture=${value?.crop ?? crop ?? "rice"}`;
  return (
    <form action={action} className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      {value ? <input type="hidden" name="id" value={value.id} /> : null}
      <div className="space-y-5">
        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={1} title="La variété" text="Son nom tel que les producteurs et les semenciers l'utilisent." />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[13px] font-semibold">Culture</span>
              {value ? (
                <input value={VARIETY_CROPS.find(([c]) => c === value.crop)?.[1] ?? value.crop} disabled className={field} />
              ) : (
                <select name="crop" defaultValue={crop ?? "rice"} className={field}>
                  {VARIETY_CROPS.map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Nom</span>
              <input name="name" required maxLength={100} defaultValue={value?.name} placeholder="Sahel 108" className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">
                Code ou synonyme <span className="font-normal text-muted">(facultatif)</span>
              </span>
              <input name="code" maxLength={32} defaultValue={value?.code} placeholder="IR 13240-108-2-2-3" className={field} />
            </label>
          </div>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={2} title="Le cycle" text="Du semis à la maturité, en jours. Laissez vide si la source ne le donne pas." />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[13px] font-semibold">Au plus tôt</span>
              <input name="cycle_days_min" type="number" min={20} max={400} defaultValue={value?.cycle_days_min ?? ""} className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Au plus tard</span>
              <input name="cycle_days_max" type="number" min={20} max={400} defaultValue={value?.cycle_days_max ?? ""} className={field} />
            </label>
          </div>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Caractéristiques</span>
            <textarea
              name="traits"
              rows={4}
              maxLength={2000}
              defaultValue={value?.traits}
              placeholder="Rendement potentiel, tolérances (salinité, froid), sensibilités, usage."
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] focus:border-brand-600 focus:outline-none"
            />
          </label>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={3} title="La source" text="D'où vient l'information : catalogue, fiche ISRA ou SAED, essai, terrain." />
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Source</span>
            <input name="source" maxLength={255} defaultValue={value?.source} placeholder="Catalogue national des variétés, ISRA" className={field} />
          </label>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">
              Lien <span className="font-normal text-muted">(facultatif)</span>
            </span>
            <input name="source_url" type="url" maxLength={500} defaultValue={value?.source_url} placeholder="https://" className={field} />
          </label>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card className="rounded-2xl p-5">
          <p className="text-[14px] font-semibold">Avant d&apos;enregistrer</p>
          <p className="mt-1 text-[13.5px] text-muted">
            {value?.status === "validated"
              ? "Cette variété est validée : la modifier la repasse « à confirmer » jusqu'à ce qu'un agronome principal la revoie."
              : "La variété sera « à confirmer ». Elle ne sera proposée dans les cycles qu'après validation par un agronome principal."}
          </p>
          {state.status === "error" ? (
            <Alert tone="danger" className="mt-3">
              {state.message}
            </Alert>
          ) : null}
          <div className="mt-4 flex flex-col gap-2">
            <Button type="submit" disabled={pending}>
              {value ? "Enregistrer les modifications" : "Proposer la variété"}
            </Button>
            <Link href={back} className="text-center text-[13.5px] font-semibold text-muted hover:text-ink">
              Annuler
            </Link>
          </div>
        </Card>
      </aside>
    </form>
  );
}
