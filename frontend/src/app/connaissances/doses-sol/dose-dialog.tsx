"use client";

import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { doseErrors } from "@/lib/soil-thresholds";

import {
  type DoseInput,
  type DoseState,
  decideSoilDose,
  saveSoilDose,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Choice = { code: string; label: string };
export type DoseOptions = {
  steps: Choice[];
  crops: Choice[];
  zones: Choice[];
  sectors: Choice[];
};

const BLANK: DoseInput = {
  step_code: "lime",
  crop: "",
  zone: "",
  sector: "",
  product: "",
  dose_min: "",
  dose_max: "",
  unit: "t/ha",
  days_before_sowing: "",
  instructions: "",
  source: "",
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

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Création ou modification d'une dose ; une modification la repasse en brouillon. */
export function DoseButton({
  options,
  value,
  page,
}: {
  options: DoseOptions;
  value?: DoseInput;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  const [form, setForm] = useState<DoseInput>(value ?? BLANK);
  const [result, setResult] = useState<DoseState>({ status: "idle" });
  const [pending, start] = useTransition();
  const errors = doseErrors(form);
  const set = (change: Partial<DoseInput>) =>
    setForm((f) => ({ ...f, ...change }));

  const submit = () =>
    start(async () => {
      const r = await saveSoilDose(form);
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
          aria-label="Modifier la dose"
        >
          <Pencil aria-hidden />
          Modifier
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouvelle dose
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={value ? "Modifier la dose" : "Nouvelle dose"}
        description={
          value
            ? "Enregistrer repasse la dose en brouillon : il faudra la valider de nouveau."
            : "Produit et dose par hectare pour une étape du bilan de sol. Créée en brouillon. Jamais de produit phytosanitaire."
        }
      >
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          {result.status === "error" ? (
            <Alert tone="danger">{result.message}</Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Pick
              id="sd-step"
              label="Étape"
              value={form.step_code}
              onChange={(v) => set({ step_code: v })}
              choices={options.steps}
            />
            <Pick
              id="sd-crop"
              label="Culture"
              value={form.crop}
              onChange={(v) => set({ crop: v })}
              all="Toutes les cultures"
              choices={options.crops}
            />
            <Pick
              id="sd-zone"
              label="Zone"
              value={form.zone}
              onChange={(v) => set({ zone: v })}
              all="Toutes les zones"
              choices={options.zones}
            />
            <Pick
              id="sd-sector"
              label="Secteur"
              value={form.sector}
              onChange={(v) => set({ sector: v })}
              all="Tous les secteurs"
              choices={options.sectors}
            />
          </div>
          <Field
            id="sd-product"
            label="Produit"
            value={form.product}
            onChange={(v) => set({ product: v })}
            placeholder="Chaux agricole, gypse, NPK 15-15-15…"
          />
          <div className="grid grid-cols-3 gap-3">
            <Field
              id="sd-min"
              label="Dose min"
              value={form.dose_min}
              onChange={(v) => set({ dose_min: v })}
              inputMode="decimal"
            />
            <Field
              id="sd-max"
              label="Dose max"
              value={form.dose_max}
              onChange={(v) => set({ dose_max: v })}
              inputMode="decimal"
            />
            <Pick
              id="sd-unit"
              label="Unité"
              value={form.unit}
              onChange={(v) => set({ unit: v })}
              choices={[
                { code: "t/ha", label: "t/ha" },
                { code: "kg/ha", label: "kg/ha" },
              ]}
            />
          </div>
          <Field
            id="sd-days"
            label="Jours avant le semis (vide : moment du bilan)"
            value={form.days_before_sowing}
            onChange={(v) => set({ days_before_sowing: v })}
            inputMode="numeric"
          />
          <Field
            id="sd-instr"
            label="Mode d'emploi"
            value={form.instructions}
            onChange={(v) => set({ instructions: v })}
            placeholder="À épandre puis incorporer…"
          />
          <Field
            id="sd-source"
            label="Source"
            value={form.source}
            onChange={(v) => set({ source: v })}
            placeholder="Fiche SAED, ISRA, analyse de laboratoire…"
          />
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

export function DoseDecision({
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
  const [state, action, pending] = useActionState(decideSoilDose, {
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
