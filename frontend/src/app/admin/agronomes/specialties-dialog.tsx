"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type SpecialtyState, saveSpecialties } from "./actions";

export type Choice = { code: string; name: string };
export type Specialties = {
  title: string;
  crops: string[];
  zones: string[];
  organizations: string[];
  /** Lot 26A : agronome principal (toutes les coopératives). */
  principal: boolean;
  /** Lot 26B : coopératives dont il n'a pas encore accepté l'invitation. */
  pending?: string[];
};
/** Organisation qu'un agronome PEST AI peut piloter, avec son référent actuel. */
export type LeadChoice = Choice & { currentLead: string | null };

/** Cultures et zones suivies : elles filtrent la file de diagnostics et les notifications. */
export function SpecialtiesDialog({
  userId,
  name,
  value,
  crops,
  zones,
  leadChoices,
  page,
  href,
}: {
  userId: string;
  name: string;
  value: Specialties;
  crops: Choice[];
  zones: Choice[];
  /** Seulement pour un agronome de l'équipe PEST AI : coopératives dont il est référent. */
  leadChoices?: LeadChoice[];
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
  const [state, action, pending] = useActionState<SpecialtyState, FormData>(
    async (prev, form) => {
      const next = await saveSpecialties(prev, form);
      if (next.status === "done") close();
      return next;
    },
    { status: "idle" },
  );
  return (
    <>
      {page ? null : href ? (
        <Button asChild variant="ghost" size="sm">
          <Link href={href}>Spécialités</Link>
        </Button>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Spécialités
      </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={name}
        description="Cultures, zones et coopératives suivies : elles orientent sa file de diagnostics et ses alertes."
      >
        <form action={action}>
          <input type="hidden" name="user_id" value={userId} />
          <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            <div className="space-y-1.5">
              <Label htmlFor={`title-${userId}`}>Fonction</Label>
              <Input
                id={`title-${userId}`}
                name="title"
                defaultValue={value.title}
                placeholder="Ex. ingénieur agronome, phytopathologiste"
              />
            </div>
            <Group
              legend="Cultures"
              name="crops"
              options={crops}
              selected={value.crops}
            />
            <Group
              legend="Zones"
              name="zones"
              options={zones}
              selected={value.zones}
            />
            {leadChoices ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3 has-[:checked]:border-gold has-[:checked]:bg-warning-bg">
                <input type="hidden" name="principal_field" value="1" />
                <input type="hidden" name="was_principal" value={value.principal ? "1" : "0"} />
                <input
                  type="checkbox"
                  name="principal"
                  defaultChecked={value.principal}
                  className="mt-1 accent-forest"
                />
                <span>
                  <span className="block text-[14px] font-semibold">
                    Agronome principal
                  </span>
                  <span className="block text-[12.5px] text-muted">
                    Voit toutes les coopératives et tous les diagnostics, et
                    reçoit les demandes sans référent. Sinon : seulement les
                    coopératives dont il est référent.
                  </span>
                </span>
              </label>
            ) : null}
            {leadChoices ? (
              <fieldset>
                <input type="hidden" name="lead_field" value="1" />
                <legend className="text-[14px] font-semibold">
                  Coopératives pilotées
                </legend>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  Agronome référent : leurs demandes de diagnostic lui sont
                  proposées en premier. Une coopérative n&apos;a qu&apos;un
                  référent. Il reçoit une invitation à accepter.
                </p>
                {leadChoices.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted">
                    Aucune organisation suivie pour l&apos;instant.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {leadChoices.map((o) => (
                      <li key={o.code}>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-[13.5px] has-[:checked]:border-forest has-[:checked]:bg-brand-50">
                          <input
                            type="checkbox"
                            name="organizations"
                            value={o.code}
                            defaultChecked={value.organizations.includes(
                              o.code,
                            )}
                            className="accent-forest"
                          />
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {o.name}
                          </span>
                          {value.pending?.includes(o.code) ? (
                            <span className="shrink-0 rounded-full bg-warning-bg px-2 py-0.5 text-[12px] font-semibold text-[#8a5a00]">
                              invitation en attente
                            </span>
                          ) : null}
                          {o.currentLead &&
                          !value.organizations.includes(o.code) ? (
                            <span className="shrink-0 text-[12px] text-muted">
                              référent : {o.currentLead}
                            </span>
                          ) : null}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            ) : null}
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={close}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </FormSurface>
    </>
  );
}

function Group({
  legend,
  name,
  options,
  selected,
}: {
  legend: string;
  name: string;
  options: Choice[];
  selected: string[];
}) {
  return (
    <fieldset>
      <legend className="text-[14px] font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.code}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-[13.5px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold"
          >
            <input
              type="checkbox"
              name={name}
              value={o.code}
              defaultChecked={selected.includes(o.code)}
              className="accent-forest"
            />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
