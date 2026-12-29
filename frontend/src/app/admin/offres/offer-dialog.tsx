"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  // Lot 49 : présentation, la même sur le site public.
  brand?: string;
  audience?: string;
  pitch?: string;
  outcomes?: string[];
  features?: string[];
  terms?: string[][];
  highlight?: string;
  is_available?: boolean;
  on_website?: boolean;
  sort_order?: number;
};

const AREA =
  "w-full rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-[14px] focus:border-brand-600 focus:outline-none";

/** Lot 49 : ce que le site public affiche de l'offre (jamais le prix ni les limites). */
function WebsiteFields({ offer }: { offer?: OfferValues }) {
  const o = offer ?? {};
  return (
    <fieldset className="space-y-4 rounded-2xl border border-line p-4">
      <legend className="px-1 text-[14px] font-semibold">Présentation sur le site</legend>
      <p className="-mt-2 text-[12.5px] text-muted">
        Le site pestai.africa lit ces textes ; il n&apos;affiche jamais le prix ni les limites.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="brand">Nom commercial</Label>
          <Input id="brand" name="brand" maxLength={40} defaultValue={o.brand} placeholder="Bennoo" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="audience">Pour qui</Label>
          <Input id="audience" name="audience" maxLength={200} defaultValue={o.audience} placeholder="Coopératives et unions de producteurs" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pitch">La promesse</Label>
        <textarea id="pitch" name="pitch" rows={2} maxLength={600} defaultValue={o.pitch} className={AREA} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="outcomes">Ce qu&apos;on obtient (une ligne chacun)</Label>
          <textarea id="outcomes" name="outcomes" rows={4} defaultValue={(o.outcomes ?? []).join("\n")} className={AREA} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="features">Fonctions incluses (une ligne chacune)</Label>
          <textarea id="features" name="features" rows={4} defaultValue={(o.features ?? []).join("\n")} className={AREA} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="terms">Conditions (« Libellé : valeur », une par ligne)</Label>
        <textarea
          id="terms"
          name="terms"
          rows={3}
          defaultValue={(o.terms ?? []).map(([k, v]) => `${k} : ${v}`).join("\n")}
          placeholder={"Durée : Par campagne, renouvelable"}
          className={AREA}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="highlight">Mention mise en avant</Label>
          <Input id="highlight" name="highlight" maxLength={80} defaultValue={o.highlight} placeholder="Recommandé pour commencer" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sort_order">Ordre sur le site</Label>
          <Input id="sort_order" name="sort_order" inputMode="numeric" defaultValue={o.sort_order ?? 100} />
        </div>
      </div>
      <div className="flex flex-wrap gap-5 text-[14px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="on_website" defaultChecked={o.on_website ?? false} className="size-4 accent-[var(--color-brand-800)]" />
          Présentée sur le site
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_available" defaultChecked={o.is_available ?? true} className="size-4 accent-[var(--color-brand-800)]" />
          Disponible (sinon « bientôt disponible »)
        </label>
      </div>
    </fieldset>
  );
}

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
  page,
  href,
}: {
  offer?: OfferValues;
  services: ServiceOption[];
  /** Lot 35 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
  href?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => {
    if (page) {
      router.push(page.back);
      router.refresh();
    } else setOpen(false);
  };
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev: FormState, form: FormData) => {
      const result = await saveOffer(prev, form);
      if (result.status === "done") close();
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      {page ? null : href ? (
        <Button
          asChild
          variant={offer ? "secondary" : "primary"}
          size={offer ? "sm" : undefined}
        >
          <Link href={href}>
            {offer ? <Pencil aria-hidden /> : <Plus aria-hidden />}
            {offer ? "Modifier" : "Nouvelle offre"}
          </Link>
        </Button>
      ) : (
        <Button
          variant={offer ? "secondary" : "primary"}
          size={offer ? "sm" : undefined}
          onClick={() => setOpen(true)}
        >
          {offer ? <Pencil aria-hidden /> : <Plus aria-hidden />}
          {offer ? "Modifier" : "Nouvelle offre"}
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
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
          <WebsiteFields offer={offer} />
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button type="button" variant="ghost" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer
            </Button>
          </div>
        </form>
      </FormSurface>
    </>
  );
}
