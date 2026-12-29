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
  // Lot 48 : fiche de la variété.
  breeder: string;
  origin: string;
  release_year: number | null;
  variety_type: string;
  seasons: string[];
  zones: string;
  yield_min_t_ha: string | null;
  yield_max_t_ha: string | null;
  seed_rate_kg_ha: string | null;
  description: string;
  tolerances: string;
  resistances: string;
  cultivation: string;
  market: string;
  seed_supply: string;
};

const area =
  "mt-1.5 w-full rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] focus:border-brand-600 focus:outline-none";

const SEASON_CHOICES = [
  ["rainy", "Hivernage"],
  ["cold_dry", "Contre-saison froide"],
  ["hot_dry", "Contre-saison chaude"],
] as const;

const TYPE_CHOICES = [
  ["pure_line", "Lignée pure"],
  ["hybrid", "Hybride F1"],
  ["open_pollinated", "Population (pollinisation libre)"],
  ["local", "Variété locale"],
  ["other", "Autre"],
] as const;

function Text({ name, label, hint, value, rows = 3 }: { name: string; label: string; hint: string; value?: string; rows?: number }) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold">{label}</span>
      <textarea name={name} rows={rows} maxLength={3000} defaultValue={value} placeholder={hint} className={area} />
    </label>
  );
}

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
  const back = value ? `/connaissances/varietes/${value.id}` : `/connaissances/varietes?culture=${crop ?? "rice"}`;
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
            <label className="block">
              <span className="text-[13px] font-semibold">Type</span>
              <select name="variety_type" defaultValue={value?.variety_type ?? ""} className={field}>
                <option value="">À préciser</option>
                {TYPE_CHOICES.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Obtenteur</span>
              <input name="breeder" maxLength={150} defaultValue={value?.breeder} placeholder="ISRA, AfricaRice, Technisem…" className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Origine</span>
              <input name="origin" maxLength={150} defaultValue={value?.origin} placeholder="Lignée ou croisement" className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Année d&apos;homologation</span>
              <input name="release_year" type="number" min={1950} max={2100} defaultValue={value?.release_year ?? ""} className={field} />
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
          <fieldset className="mt-4">
            <legend className="text-[13px] font-semibold">Saisons conseillées</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEASON_CHOICES.map(([code, label]) => (
                <label key={code} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-[14px] has-[:checked]:border-forest has-[:checked]:bg-brand-50">
                  <input type="checkbox" name="seasons" value={code} defaultChecked={value?.seasons.includes(code)} className="accent-[var(--color-forest)]" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-4 block">
            <span className="text-[13px] font-semibold">Zones conseillées</span>
            <input name="zones" maxLength={255} defaultValue={value?.zones} placeholder="Delta, moyenne vallée, Niayes…" className={field} />
          </label>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={3} title="Rendement et semis" text="Les chiffres de référence, en conduite normale." />
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[13px] font-semibold">Rendement courant (t/ha)</span>
              <input name="yield_min_t_ha" inputMode="decimal" defaultValue={value?.yield_min_t_ha ?? ""} placeholder="6" className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Rendement potentiel (t/ha)</span>
              <input name="yield_max_t_ha" inputMode="decimal" defaultValue={value?.yield_max_t_ha ?? ""} placeholder="10" className={field} />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Dose de semis (kg/ha)</span>
              <input name="seed_rate_kg_ha" inputMode="decimal" defaultValue={value?.seed_rate_kg_ha ?? ""} placeholder="100" className={field} />
            </label>
          </div>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={4} title="Description et comportement" text="Ce qui la distingue au champ, et comment elle réagit." />
          <div className="mt-4 space-y-4">
            <Text name="description" label="Description" hint="Plante, grain ou fruit : taille, forme, couleur, aspect." value={value?.description} />
            <Text name="tolerances" label="Tolérances" hint="Salinité, sécheresse, froid, chaleur, submersion." value={value?.tolerances} />
            <Text name="resistances" label="Résistances et sensibilités" hint="Maladies et ravageurs : résistante à…, sensible à…" value={value?.resistances} />
          </div>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={5} title="Conduite et marché" text="Ce que l'agent et le producteur doivent savoir." />
          <div className="mt-4 space-y-4">
            <Text name="cultivation" label="Conseils de conduite" hint="Densité, fumure, irrigation, désherbage, récolte." value={value?.cultivation} />
            <Text name="market" label="Qualité, usage et marché" hint="Qualité du grain ou du fruit, conservation, demande, prix." value={value?.market} />
            <Text name="seed_supply" label="Où trouver les semences" hint="Semenciers, coopératives semencières, distributeurs." value={value?.seed_supply} rows={2} />
            <Text name="traits" label="Points clés" hint="Ce qu'il faut retenir en deux lignes." value={value?.traits} rows={2} />
          </div>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <Step n={6} title="La source" text="D'où vient l'information : catalogue, fiche ISRA ou SAED, essai, terrain." />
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
