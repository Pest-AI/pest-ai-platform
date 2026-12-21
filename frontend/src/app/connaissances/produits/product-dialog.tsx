"use client";

import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState } from "react";
import type * as React from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type ProductState, saveProduct } from "./actions";

export type Choice = { code: string; name: string; crops?: string[] };
export type ProductValue = {
  id?: string;
  name: string;
  active_ingredients: string;
  formulation: string;
  registration_number: string;
  registration_holder: string;
  distributor: string;
  dose: string;
  pre_harvest_days: number | null;
  toxicity_class: string;
  safety_note: string;
  valid_until: string | null;
  source: string;
  crops: string[];
  issues: string[];
  status: string;
};

export const EMPTY_PRODUCT: ProductValue = {
  name: "",
  active_ingredients: "",
  formulation: "",
  registration_number: "",
  registration_holder: "",
  distributor: "",
  dose: "",
  pre_harvest_days: null,
  toxicity_class: "",
  safety_note: "",
  valid_until: null,
  source: "",
  crops: [],
  issues: [],
  status: "active",
};

function Field({
  id,
  label,
  children,
  hint,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

/** Ajout ou modification d'un produit : identité, homologation, cultures et problèmes visés, dose. */
export function ProductDialog({
  value,
  crops,
  issues,
  trigger,
  page,
}: {
  value: ProductValue;
  crops: Choice[];
  issues: Choice[];
  trigger: string;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  const [chosenCrops, setChosenCrops] = useState<string[]>(value.crops);
  const [filter, setFilter] = useState("");
  const [state, action, pending] = useActionState<ProductState, FormData>(
    async (prev, form) => {
      const next = await saveProduct(prev, form);
      if (next.status === "done") {
        if (page) {
          router.push(page.back);
          router.refresh();
        } else setOpen(false);
      }
      return next;
    },
    { status: "idle" },
  );
  const p = value.id ?? "nouveau";
  const shownIssues = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return issues.filter(
      (i) =>
        value.issues.includes(i.code) ||
        ((!chosenCrops.length ||
          (i.crops ?? []).some((c) => chosenCrops.includes(c))) &&
          (!q || i.name.toLowerCase().includes(q))),
    );
  }, [issues, chosenCrops, filter, value.issues]);

  return (
    <>
      {page ? null : (
        <Button
          variant={value.id ? "ghost" : "primary"}
          size="sm"
          onClick={() => setOpen(true)}
        >
          {trigger}
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={value.id ? value.name : "Nouveau produit homologué"}
        description="Tel qu'il figure sur la liste officielle d'homologation. Seuls les produits homologués pour la culture et le problème peuvent être recommandés."
      >
        <form action={action}>
          {value.id ? <input type="hidden" name="id" value={value.id} /> : null}
          <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5">
            {state.status === "error" ? <Alert>{state.message}</Alert> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`n-${p}`} label="Nom commercial">
                <Input
                  id={`n-${p}`}
                  name="name"
                  required
                  defaultValue={value.name}
                />
              </Field>
              <Field id={`a-${p}`} label="Matière(s) active(s) et teneur">
                <Input
                  id={`a-${p}`}
                  name="active_ingredients"
                  required
                  defaultValue={value.active_ingredients}
                  placeholder="Ex. Emamectine benzoate 19,2 g/L"
                />
              </Field>
              <Field id={`r-${p}`} label="N° d'homologation">
                <Input
                  id={`r-${p}`}
                  name="registration_number"
                  defaultValue={value.registration_number}
                  className="font-mono"
                />
              </Field>
              <Field id={`f-${p}`} label="Formulation">
                <Input
                  id={`f-${p}`}
                  name="formulation"
                  defaultValue={value.formulation}
                  placeholder="EC, WP, SC…"
                />
              </Field>
              <Field id={`h-${p}`} label="Détenteur de l'homologation">
                <Input
                  id={`h-${p}`}
                  name="registration_holder"
                  defaultValue={value.registration_holder}
                />
              </Field>
              <Field id={`d-${p}`} label="Distributeur">
                <Input
                  id={`d-${p}`}
                  name="distributor"
                  defaultValue={value.distributor}
                />
              </Field>
              <Field id={`do-${p}`} label="Dose homologuée">
                <Input
                  id={`do-${p}`}
                  name="dose"
                  required
                  defaultValue={value.dose}
                  placeholder="Ex. 0,5 L/ha"
                />
              </Field>
              <Field id={`dar-${p}`} label="Délai avant récolte (jours)">
                <Input
                  id={`dar-${p}`}
                  name="pre_harvest_days"
                  inputMode="numeric"
                  defaultValue={value.pre_harvest_days ?? ""}
                />
              </Field>
              <Field id={`t-${p}`} label="Classe de toxicité">
                <Input
                  id={`t-${p}`}
                  name="toxicity_class"
                  defaultValue={value.toxicity_class}
                  placeholder="Ex. OMS II"
                />
              </Field>
              <Field id={`v-${p}`} label="Homologué jusqu'au">
                <Input
                  id={`v-${p}`}
                  name="valid_until"
                  type="date"
                  defaultValue={value.valid_until ?? ""}
                />
              </Field>
            </div>
            <Field
              id={`s-${p}`}
              label="Précautions (protection, mélange, zone de non-traitement)"
            >
              <textarea
                id={`s-${p}`}
                name="safety_note"
                rows={2}
                defaultValue={value.safety_note}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-[14px] focus:border-leaf focus:outline-none"
              />
            </Field>
            <fieldset>
              <legend className="text-[14px] font-semibold">
                Cultures autorisées
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {crops.map((c) => (
                  <label
                    key={c.code}
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-[13.5px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold"
                  >
                    <input
                      type="checkbox"
                      name="crops"
                      value={c.code}
                      defaultChecked={value.crops.includes(c.code)}
                      onChange={(e) =>
                        setChosenCrops((cur) =>
                          e.target.checked
                            ? [...cur, c.code]
                            : cur.filter((x) => x !== c.code),
                        )
                      }
                      className="accent-forest"
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-[14px] font-semibold">
                Problèmes visés
              </legend>
              <Input
                aria-label="Chercher un problème"
                placeholder="Chercher un problème…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="mt-2"
              />
              <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
                {shownIssues.length ? (
                  shownIssues.map((i) => (
                    <label
                      key={i.code}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13.5px] hover:bg-surface"
                    >
                      <input
                        type="checkbox"
                        name="issues"
                        value={i.code}
                        defaultChecked={value.issues.includes(i.code)}
                        className="accent-forest"
                      />
                      {i.name}
                    </label>
                  ))
                ) : (
                  <p className="px-2 py-1.5 text-[13px] text-muted">
                    Aucun problème pour ces cultures.
                  </p>
                )}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id={`src-${p}`}
                label="Source"
                hint="Liste officielle, distributeur, date."
              >
                <Input
                  id={`src-${p}`}
                  name="source"
                  defaultValue={value.source}
                />
              </Field>
              <Field id={`st-${p}`} label="Statut">
                <select
                  id={`st-${p}`}
                  name="status"
                  defaultValue={value.status}
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-[14px]"
                >
                  <option value="active">Homologué</option>
                  <option value="withdrawn">
                    Retiré (plus jamais proposé)
                  </option>
                </select>
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
            <Button type="button" variant="secondary" onClick={close}>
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
