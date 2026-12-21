"use client";

import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { thresholdErrors } from "@/lib/soil-thresholds";

import {
  type ThresholdInput,
  type ThresholdState,
  decideSoilThreshold,
  saveSoilThreshold,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Choice = { code: string; label: string };
export type ThresholdOptions = {
  parameters: (Choice & { unit: string })[];
  crops: Choice[];
  zones: Choice[];
  sectors: Choice[];
};

const BLANK: ThresholdInput = {
  parameter: "ph",
  crop: "",
  zone: "",
  sector: "",
  alert_low: "",
  ideal_min: "",
  ideal_max: "",
  alert_high: "",
  source: "",
  notes: "",
};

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
  all?: string;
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
        {all !== undefined ? <option value="">{all}</option> : null}
        {choices.map((c) => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Bound({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        placeholder="—"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Création ou modification d'un seuil de sol ; une modification le repasse en brouillon. */
export function ThresholdButton({
  options,
  value,
  page,
}: {
  options: ThresholdOptions;
  value?: ThresholdInput;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  const [form, setForm] = useState<ThresholdInput>(value ?? BLANK);
  const [result, setResult] = useState<ThresholdState>({ status: "idle" });
  const [pending, start] = useTransition();
  const errors = thresholdErrors(form);
  const set = (change: Partial<ThresholdInput>) =>
    setForm((f) => ({ ...f, ...change }));
  const unit =
    options.parameters.find((p) => p.code === form.parameter)?.unit ?? "";

  const submit = () =>
    start(async () => {
      const r = await saveSoilThreshold(form);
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
          aria-label="Modifier le seuil"
        >
          <Pencil aria-hidden />
          Modifier
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouveau seuil
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={value ? "Modifier le seuil" : "Nouveau seuil de sol"}
        description={
          value
            ? "Enregistrer repasse le seuil en brouillon : il faudra le valider de nouveau."
            : "Zone idéale et alertes d'une mesure, pour toutes les cultures ou une culture. Créé en brouillon."
        }
      >
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          {result.status === "error" ? (
            <Alert tone="danger">{result.message}</Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Pick
              id="st-param"
              label="Mesure"
              value={form.parameter}
              onChange={(v) => set({ parameter: v })}
              choices={options.parameters}
            />
            <Pick
              id="st-crop"
              label="Culture"
              value={form.crop}
              onChange={(v) => set({ crop: v })}
              all="Toutes les cultures"
              choices={options.crops}
            />
            <Pick
              id="st-zone"
              label="Zone"
              value={form.zone}
              onChange={(v) => set({ zone: v })}
              all="Toutes les zones"
              choices={options.zones}
            />
            <Pick
              id="st-sector"
              label="Secteur"
              value={form.sector}
              onChange={(v) => set({ sector: v })}
              all="Tous les secteurs"
              choices={options.sectors}
            />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-[13.5px] font-semibold">
              Bornes{unit ? ` (${unit})` : ""} : vide si sans objet
            </legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Bound
                id="st-alo"
                label="Alerte basse"
                value={form.alert_low}
                onChange={(v) => set({ alert_low: v })}
              />
              <Bound
                id="st-imin"
                label="Idéal min"
                value={form.ideal_min}
                onChange={(v) => set({ ideal_min: v })}
              />
              <Bound
                id="st-imax"
                label="Idéal max"
                value={form.ideal_max}
                onChange={(v) => set({ ideal_max: v })}
              />
              <Bound
                id="st-ahi"
                label="Alerte haute"
                value={form.alert_high}
                onChange={(v) => set({ alert_high: v })}
              />
            </div>
            <p className="text-[12.5px] text-muted">
              Sous l&apos;alerte basse ou au-dessus de l&apos;alerte haute :
              critique. Entre l&apos;alerte et l&apos;idéal : à surveiller.
            </p>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="st-source">Source</Label>
            <Input
              id="st-source"
              value={form.source}
              maxLength={255}
              placeholder="SAED, ISRA, analyse de laboratoire…"
              onChange={(e) => set({ source: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="st-notes">Remarque</Label>
            <Input
              id="st-notes"
              value={form.notes}
              maxLength={4000}
              onChange={(e) => set({ notes: e.target.value })}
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

export function ThresholdDecision({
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
  const [state, action, pending] = useActionState(decideSoilThreshold, {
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
