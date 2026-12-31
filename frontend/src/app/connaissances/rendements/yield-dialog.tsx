"use client";

import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { yieldErrors } from "@/lib/yields";

import {
  type YieldInput,
  type YieldState,
  decideReferenceYield,
  saveReferenceYield,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Choice = { code: string; label: string };
export type YieldOptions = {
  crops: Choice[];
  zones: Choice[];
  seasons: Choice[];
  sectors: Choice[];
  water_regimes: Choice[];
  /** ADR-0012 : variétés validées de chaque culture (code = identifiant de la variété). */
  varieties?: Record<string, Choice[]>;
};

const BLANK: YieldInput = {
  crop: "",
  variety: "",
  zone: "vfs",
  sector: "",
  season_type: "",
  water_regime: "",
  low_t_ha: Number.NaN,
  typical_t_ha: Number.NaN,
  high_t_ha: Number.NaN,
  late_sowing_loss_pct: null,
  severe_problem_loss_pct: null,
  source: "",
  notes: "",
};

const num = (v: string) =>
  v === "" ? Number.NaN : Number(v.replace(",", "."));
const show = (n: number | null) =>
  n === null || !Number.isFinite(n) ? "" : String(n);

function Pick({
  id,
  label,
  value,
  onChange,
  all,
  choices,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  all: string;
  choices: Choice[];
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={SELECT}
      >
        <option value="">{all}</option>
        {choices.map((c) => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Number_({
  id,
  label,
  value,
  onChange,
  step,
  placeholder,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (n: number) => void;
  step: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        type="number"
        min={0}
        step={step}
        placeholder={placeholder}
        value={show(value)}
        onChange={(e) => onChange(num(e.target.value))}
      />
    </div>
  );
}

/** Création ou modification d'un rendement de référence ; une modification le repasse en brouillon. */
export function YieldButton({
  options,
  value,
  page,
}: {
  options: YieldOptions;
  value?: YieldInput;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  const [form, setForm] = useState<YieldInput>(value ?? BLANK);
  const [result, setResult] = useState<YieldState>({ status: "idle" });
  const [pending, start] = useTransition();
  const errors = yieldErrors(form);
  const set = (change: Partial<YieldInput>) =>
    setForm((f) => ({ ...f, ...change }));
  const loss = (n: number) => (Number.isFinite(n) ? n : null);

  const submit = () =>
    start(async () => {
      const r = await saveReferenceYield(form);
      setResult(r);
      if (r.status === "done") {
        if (page) {
          router.push(page.back);
          router.refresh();
          return;
        }
        setOpen(false);
        if (!value) setForm(BLANK);
      }
    });

  return (
    <>
      {page ? null : value ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label="Modifier le rendement de référence"
        >
          <Pencil aria-hidden />
          Modifier
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouveau rendement
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={
          value ? "Modifier le rendement" : "Nouveau rendement de référence"
        }
        description={
          value
            ? "Enregistrer repasse le rendement en brouillon : il faudra le valider de nouveau."
            : "Fourchette en tonnes par hectare et pertes à appliquer. Créé en brouillon."
        }
      >
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          {result.status === "error" ? (
            <Alert tone="danger">{result.message}</Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ry-crop">Culture</Label>
              <select
                id="ry-crop"
                value={form.crop}
                onChange={(e) => set({ crop: e.target.value, variety: "" })}
                className={SELECT}
              >
                <option value="" disabled>
                  Choisir…
                </option>
                {options.crops.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            {options.varieties?.[form.crop]?.length ? (
              <Pick
                id="ry-variety"
                label="Variété"
                value={form.variety}
                onChange={(v) => set({ variety: v })}
                all="Toutes les variétés"
                choices={options.varieties[form.crop] ?? []}
              />
            ) : null}
            <Pick
              id="ry-season"
              label="Saison"
              value={form.season_type}
              onChange={(v) => set({ season_type: v })}
              all="Toutes les saisons"
              choices={options.seasons}
            />
            <Pick
              id="ry-zone"
              label="Zone"
              value={form.zone}
              onChange={(v) => set({ zone: v })}
              all="Toutes les zones"
              choices={options.zones}
            />
            <Pick
              id="ry-sector"
              label="Secteur"
              value={form.sector}
              onChange={(v) => set({ sector: v })}
              all="Tous les secteurs"
              choices={options.sectors}
            />
            <Pick
              id="ry-water"
              label="Régime d'eau"
              value={form.water_regime}
              onChange={(v) => set({ water_regime: v })}
              all="Tous les régimes"
              choices={options.water_regimes}
            />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-[13.5px] font-semibold">
              Rendement en tonnes par hectare
            </legend>
            <div className="grid grid-cols-3 gap-3">
              <Number_
                id="ry-low"
                label="Bas"
                step="0.1"
                value={form.low_t_ha}
                onChange={(n) => set({ low_t_ha: n })}
              />
              <Number_
                id="ry-typical"
                label="Habituel"
                step="0.1"
                value={form.typical_t_ha}
                onChange={(n) => set({ typical_t_ha: n })}
              />
              <Number_
                id="ry-high"
                label="Haut"
                step="0.1"
                value={form.high_t_ha}
                onChange={(n) => set({ high_t_ha: n })}
              />
            </div>
          </fieldset>
          <fieldset className="space-y-1.5">
            <legend className="text-[13.5px] font-semibold">
              Pertes à appliquer (%, vide : aucune)
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Number_
                id="ry-late"
                label="Semé après la fenêtre"
                step="1"
                value={form.late_sowing_loss_pct}
                onChange={(n) => set({ late_sowing_loss_pct: loss(n) })}
              />
              <Number_
                id="ry-severe"
                label="Problème grave validé"
                step="1"
                value={form.severe_problem_loss_pct}
                onChange={(n) => set({ severe_problem_loss_pct: loss(n) })}
              />
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="ry-source">Source</Label>
            <Input
              id="ry-source"
              value={form.source}
              maxLength={255}
              placeholder="SAED, ISRA, essai, moyenne des campagnes…"
              onChange={(e) => set({ source: e.target.value })}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">
          {errors.length ? (
            <span className="mr-auto text-[12.5px] text-danger">
              {errors[0]}
            </span>
          ) : null}
          <Button variant="ghost" onClick={close}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={pending || errors.length > 0}>
            {pending ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : null}
            Enregistrer
          </Button>
        </div>
      </FormSurface>
    </>
  );
}

export function YieldDecision({
  id,
  decision,
  label,
  confirm,
}: {
  id: string;
  decision: "validate" | "retire";
  label: string;
  confirm: string;
}) {
  const [state, action, pending] = useActionState(decideReferenceYield, {
    status: "idle",
  });
  return (
    <form action={action} className="inline-flex flex-col items-end">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <Button
        type="submit"
        size="sm"
        variant={decision === "validate" ? "primary" : "ghost"}
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm(confirm)) e.preventDefault();
        }}
      >
        {label}
      </Button>
      {state.status === "error" ? (
        <span className="text-[12px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}
