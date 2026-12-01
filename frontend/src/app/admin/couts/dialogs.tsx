"use client";

import { useActionState, useState } from "react";
import type * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import {
  type CostState,
  addFixedCost,
  addPrice,
  endFixedCost,
  setBudget,
} from "./actions";

type Action = (prev: CostState, form: FormData) => Promise<CostState>;

function FormDialog({
  trigger,
  variant = "secondary",
  title,
  description,
  action,
  submit,
  children,
}: {
  trigger: string;
  variant?: "primary" | "secondary" | "ghost";
  title: string;
  description?: string;
  action: Action;
  submit: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState<CostState, FormData>(
    async (prev, form) => {
      const next = await action(prev, form);
      if (next.status === "done") setOpen(false);
      return next;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
      >
        <form action={run}>
          <div className="space-y-4 px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            {children}
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : submit}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

const SELECT =
  "h-10 w-full rounded-xl border border-line bg-canvas px-3 text-[14px] focus:border-leaf focus:outline-none";

function MonthSelect({
  id,
  name,
  months,
  value,
}: {
  id: string;
  name: string;
  months: [string, string][];
  value: string;
}) {
  return (
    <select id={id} name={name} defaultValue={value} className={SELECT}>
      {months.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function BudgetDialog({
  current,
  months,
  month,
}: {
  current: { amount: number | null; rate: number | null };
  months: [string, string][];
  month: string;
}) {
  return (
    <FormDialog
      trigger={current.amount ? "Modifier le budget" : "Fixer un budget"}
      variant="primary"
      title="Budget mensuel"
      description="IA et coûts fixes compris. Les Super Admins sont prévenus à 80 % puis à 100 %. Le budget s'applique à partir du mois choisi ; les mois passés gardent le leur."
      action={setBudget}
      submit="Enregistrer le budget"
    >
      <Field id="budget-amount" label="Montant par mois (dollars US)">
        <Input
          id="budget-amount"
          name="amount_usd"
          inputMode="decimal"
          required
          defaultValue={current.amount ?? ""}
          placeholder="Ex. 60"
        />
      </Field>
      <Field id="budget-month" label="À partir de">
        <MonthSelect
          id="budget-month"
          name="valid_from"
          months={months}
          value={month}
        />
      </Field>
      <Field
        id="budget-rate"
        label="Taux de change (FCFA pour 1 $), facultatif"
        hint="Saisi par vous, pour afficher l'équivalent en FCFA. Laissez vide pour n'afficher que les dollars."
      >
        <Input
          id="budget-rate"
          name="xof_per_usd"
          inputMode="decimal"
          defaultValue={current.rate ?? ""}
        />
      </Field>
    </FormDialog>
  );
}

export function FixedCostDialog({
  categories,
  months,
  month,
}: {
  categories: [string, string][];
  months: [string, string][];
  month: string;
}) {
  return (
    <FormDialog
      trigger="Ajouter un coût fixe"
      title="Coût fixe"
      description="Hébergement, base de données, stockage, SMS, domaines… Montant tel qu'il apparaît sur la facture."
      action={addFixedCost}
      submit="Ajouter"
    >
      <Field id="cost-label" label="Libellé">
        <Input
          id="cost-label"
          name="label"
          required
          maxLength={120}
          placeholder="Ex. API Render (Starter)"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="cost-category" label="Catégorie">
          <select id="cost-category" name="category" className={SELECT}>
            {categories.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="cost-amount" label="Montant (dollars US)">
          <Input
            id="cost-amount"
            name="amount_usd"
            inputMode="decimal"
            required
            placeholder="Ex. 7"
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="cost-kind" label="Fréquence">
          <select id="cost-kind" name="recurring" className={SELECT}>
            <option value="monthly">Chaque mois</option>
            <option value="once">Une seule fois</option>
          </select>
        </Field>
        <Field id="cost-month" label="Premier mois (ou mois du paiement)">
          <MonthSelect
            id="cost-month"
            name="start_month"
            months={months}
            value={month}
          />
        </Field>
      </div>
    </FormDialog>
  );
}

export function EndCostDialog({
  id,
  label,
  months,
  month,
}: {
  id: string;
  label: string;
  months: [string, string][];
  month: string;
}) {
  return (
    <FormDialog
      trigger="Arrêter"
      variant="ghost"
      title={`Arrêter « ${label} »`}
      description="Le coût reste compté jusqu'au mois choisi inclus, puis plus du tout. Rien n'est supprimé."
      action={endFixedCost}
      submit="Arrêter ce coût"
    >
      <input type="hidden" name="id" value={id} />
      <Field id={`end-${id}`} label="Dernier mois compté">
        <MonthSelect
          id={`end-${id}`}
          name="end_month"
          months={months}
          value={month}
        />
      </Field>
    </FormDialog>
  );
}

export function PriceDialog({ today }: { today: string }) {
  return (
    <FormDialog
      trigger="Ajouter un tarif"
      title="Tarif d'un modèle d'IA"
      description="Prix publics en dollars par million de tokens. Un tarif ne se modifie pas : un changement s'ajoute avec sa date d'effet."
      action={addPrice}
      submit="Ajouter le tarif"
    >
      <Field
        id="price-model"
        label="Modèle"
        hint="Identifiant renvoyé par l'API (ex. claude-sonnet-5-5)."
      >
        <Input
          id="price-model"
          name="model"
          required
          maxLength={80}
          className="font-mono"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="price-in" label="Entrée ($ / million)">
          <Input
            id="price-in"
            name="input_usd_per_mtok"
            inputMode="decimal"
            required
          />
        </Field>
        <Field id="price-out" label="Sortie ($ / million)">
          <Input
            id="price-out"
            name="output_usd_per_mtok"
            inputMode="decimal"
            required
          />
        </Field>
      </div>
      <Field id="price-date" label="En vigueur à partir du">
        <Input
          id="price-date"
          name="valid_from"
          type="date"
          required
          defaultValue={today}
        />
      </Field>
      <Field id="price-note" label="Source (facultatif)">
        <Input
          id="price-note"
          name="note"
          maxLength={200}
          placeholder="Ex. page des tarifs Anthropic, vérifiée le…"
        />
      </Field>
    </FormDialog>
  );
}
