"use client";

import { CalendarPlus, LoaderCircle } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { CAMPAIGN_NEXT, SEASONS, SEASON_START, campaignName } from "@/lib/agriculture";

import { type FormState, changeCampaignStatus, createCampaign, updateSpeculations } from "./actions";

export const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type CropOption = { code: string; name: string };

/** Spéculations : une case par culture active ; aucune cochée = toutes les cultures. */
function CropChecks({ crops, selected }: { crops: CropOption[]; selected?: string[] }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[14px] font-medium">Spéculations</legend>
      <div className="flex flex-wrap gap-2">
        {crops.map((c) => (
          <label
            key={c.code}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-field bg-canvas px-3 py-1.5 text-[14px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold"
          >
            <input type="checkbox" name="crops" value={c.code} defaultChecked={selected?.includes(c.code)} className="accent-[var(--color-forest)]" />
            {c.name}
          </label>
        ))}
      </div>
      <p className="text-[12px] text-muted">
        Les cycles de la campagne ne pourront porter que sur ces cultures. Aucune case cochée : toutes les cultures.
      </p>
    </fieldset>
  );
}

/** Nouvelle campagne (lot 22) : saison et année en liste, nom automatique, spéculations. */
export function NewCampaignButton({ crops }: { crops: CropOption[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(createCampaign, { status: "idle" });
  const now = new Date().getFullYear();
  const years = [now - 1, now, now + 1, now + 2];
  const [season, setSeason] = useState("rainy");
  const [year, setYear] = useState(now);
  const startOf = (s: string, y: number) => (SEASON_START[s] ? `${y}-${SEASON_START[s]}` : "");
  const [start, setStart] = useState(startOf("rainy", now));
  const pick = (s: string, y: number) => {
    setSeason(s);
    setYear(y);
    setStart(startOf(s, y));
  };
  return (
    <>
      <Button className="h-10 rounded-xl" onClick={() => setOpen(true)}>
        <CalendarPlus aria-hidden />
        Nouvelle campagne
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle campagne" description="Une campagne regroupe les cycles de culture d'une saison.">
        <form action={action} className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
          {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-season">Saison</Label>
              <select id="c-season" name="season_type" value={season} onChange={(e) => pick(e.target.value, year)} className={SELECT}>
                {Object.entries(SEASONS).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-year">Année</Label>
              <select id="c-year" name="year" value={year} onChange={(e) => pick(season, Number(e.target.value))} className={SELECT}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="rounded-lg bg-surface px-4 py-3">
            <p className="text-[12px] text-muted">Nom de la campagne</p>
            <p className="font-display text-[17px] font-semibold">{campaignName(season, year)}</p>
          </div>
          <CropChecks crops={crops} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-start">Début</Label>
              <Input id="c-start" name="start_date" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-end">
                Fin <span className="font-normal text-muted">(facultatif)</span>
              </Label>
              <Input id="c-end" name="end_date" type="date" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
              Créer la campagne
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Changer les spéculations d'une campagne (lot 22). */
export function SpeculationsButton({ campaignId, crops, selected }: { campaignId: string; crops: CropOption[]; selected: string[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await updateSpeculations(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button variant="secondary" className="h-10 rounded-xl" onClick={() => setOpen(true)}>
        Spéculations
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Spéculations de la campagne" description="Les cultures suivies pendant cette campagne.">
        <form action={action} className="space-y-4 px-6 py-5">
          {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
          <input type="hidden" name="campaign_id" value={campaignId} />
          <CropChecks crops={crops} selected={selected} />
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Boutons de changement de statut d'une campagne (planned → active → closed). */
export function CampaignStatusActions({ campaignId, status }: { campaignId: string; status: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeCampaignStatus, { status: "idle" });
  const next = CAMPAIGN_NEXT[status] ?? [];
  if (next.length === 0) return null;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="campaign_id" value={campaignId} />
      {next.map((n) => (
        <Button
          key={n.status}
          type="submit"
          name="status"
          value={n.status}
          variant={n.status === "closed" ? "secondary" : "primary"}
          disabled={pending}
          className="h-10 rounded-xl"
          onClick={(e) => {
            if (n.status === "closed" && !window.confirm("Clôturer la campagne ? Elle ne se modifiera plus et n'acceptera plus de cycle.")) {
              e.preventDefault();
            }
          }}
        >
          {n.label}
        </Button>
      ))}
      {state.status === "error" ? <span className="text-[13px] text-danger">{state.message}</span> : null}
    </form>
  );
}
