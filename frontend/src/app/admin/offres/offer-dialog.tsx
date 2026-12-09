"use client";

import { Pencil, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

import { BILLING, SELECT } from "@/lib/offers";

import { type FormState, saveOffer } from "./actions";

export type ServiceOption = { code: string; label: string };
export type LimitValues = {
  duration_seasons?: number | null;
  max_producers?: number | null;
  max_agents?: number | null;
  max_hectares?: string | null;
  coop_can_add_producers?: boolean;
  services?: string[];
  price_fcfa?: number | null;
  billing_period?: string;
};
export type OfferValues = LimitValues & {
  id?: string;
  code?: string;
  name?: string;
  description?: string;
};

/** Limites, services et prix : mêmes champs pour une offre et pour un contrat. */
export function LimitFields({
  values,
  services,
}: {
  values?: LimitValues;
  services: ServiceOption[];
}) {
  const v = values ?? {};
  const field = (
    name: string,
    label: string,
    value: number | string | null | undefined,
    hint?: string,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        inputMode="decimal"
        defaultValue={value ?? ""}
        placeholder={hint ?? "Sans limite"}
      />
    </div>
  );
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "duration_seasons",
          "Durée (saisons)",
          v.duration_seasons,
          "Sans durée fixe",
        )}
        {field("max_producers", "Producteurs au plus", v.max_producers)}
        {field("max_agents", "Agents terrain au plus", v.max_agents)}
        {field("max_hectares", "Hectares au plus", v.max_hectares)}
      </div>
      <label className="flex items-center gap-2 text-[14px]">
        <input
          type="checkbox"
          name="coop_can_add_producers"
          defaultChecked={Boolean(v.coop_can_add_producers)}
          className="size-4 accent-[var(--color-brand-800)]"
        />
        La coopérative peut enregistrer elle-même ses producteurs
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-[14px] font-semibold">
          Services inclus
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {services.map((s) => (
            <label
              key={s.code}
              className="flex items-start gap-2 text-[13.5px]"
            >
              <input
                type="checkbox"
                name="services"
                value={s.code}
                defaultChecked={(v.services ?? []).includes(s.code)}
                className="mt-0.5 size-4 accent-[var(--color-brand-800)]"
              />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("price_fcfa", "Prix (FCFA)", v.price_fcfa, "Non précisé")}
        <div className="space-y-1.5">
          <Label htmlFor="billing_period">Facturation</Label>
          <select
            id="billing_period"
            name="billing_period"
            defaultValue={v.billing_period ?? ""}
            className={SELECT}
          >
            {BILLING.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}

export function OfferDialog({
  offer,
  services,
}: {
  offer?: OfferValues;
  services: ServiceOption[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await saveOffer(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      <Button
        variant={offer ? "secondary" : "primary"}
        size={offer ? "sm" : undefined}
        onClick={() => setOpen(true)}
      >
        {offer ? <Pencil aria-hidden /> : <Plus aria-hidden />}
        {offer ? "Modifier" : "Nouvelle offre"}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={offer ? `Offre « ${offer.name} »` : "Nouvelle offre"}
        description="Une offre modifiée ne change pas les contrats déjà signés : ils gardent leurs conditions."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          {offer?.id ? (
            <input type="hidden" name="id" value={offer.id} />
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nom</Label>
              <Input
                id="name"
                name="name"
                defaultValue={offer?.name}
                placeholder="Pilote"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="code">Code</Label>
              <Input
                id="code"
                name="code"
                defaultValue={offer?.code}
                placeholder="Tiré du nom"
                disabled={Boolean(offer?.id)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              defaultValue={offer?.description}
            />
          </div>
          <LimitFields values={offer} services={services} />
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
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
