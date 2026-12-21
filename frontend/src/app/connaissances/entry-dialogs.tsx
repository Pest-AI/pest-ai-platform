"use client";

import { Check, LoaderCircle, Pencil, Plus, RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FIELDS, type FieldSpec, type Kind, MONTHS } from "@/lib/knowledge-labels";
import { cn } from "@/lib/utils";

import { type FormState, decide, importInitial, saveEntry } from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";
const AREA =
  "min-h-20 w-full rounded-lg border border-field bg-canvas px-3 py-2 text-[15px] leading-6 text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Option = { value: string; label: string };
type Values = Record<string, unknown>;

function Field({ f, id, value }: { f: FieldSpec; id: string; value: unknown }) {
  const label = (
    <Label htmlFor={id}>
      {f.label}
      {f.required ? null : <span className="font-normal text-muted"> (facultatif)</span>}
    </Label>
  );
  const hint = f.hint ? <p className="text-[12.5px] text-muted">{f.hint}</p> : null;
  if (f.type === "multi" || f.type === "months") {
    const chosen = new Set((Array.isArray(value) ? value : []).map(String));
    const options: [string, string][] =
      f.type === "months" ? MONTHS.map((m, i) => [String(i + 1), m]) : Object.entries(f.options ?? {});
    return (
      <fieldset className="space-y-1.5">
        <legend className="text-[14px] font-semibold">{f.label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {options.map(([v, t]) => (
            <label key={v} className="cursor-pointer">
              <input type="checkbox" name={f.name} value={v} defaultChecked={chosen.has(v)} className="peer sr-only" />
              <span className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-[13.5px] font-semibold peer-checked:border-forest peer-checked:bg-forest peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-gold">
                {t}
              </span>
            </label>
          ))}
        </div>
        {hint}
      </fieldset>
    );
  }
  return (
    <div className="space-y-1.5">
      {label}
      {f.type === "select" ? (
        <select id={id} name={f.name} defaultValue={String(value ?? "")} className={SELECT} required={f.required}>
          {f.required ? null : <option value="">—</option>}
          {Object.entries(f.options ?? {}).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      ) : f.type === "textarea" ? (
        <textarea id={id} name={f.name} defaultValue={String(value ?? "")} className={AREA} rows={3} />
      ) : (
        <Input id={id} name={f.name} defaultValue={String(value ?? "")} required={f.required} autoComplete="off" />
      )}
      {hint}
    </div>
  );
}

/**
 * Formulaire d'un élément de la base (problème, culture, zone, conduite à tenir), en création
 * ou en modification. Les champs viennent de FIELDS ; l'API applique les règles de validation.
 */
export function EntryDialog({
  kind,
  title,
  description,
  trigger,
  triggerVariant = "secondary",
  values = {},
  hidden = {},
  pickers = [],
  canValidate,
  href,
  page,
}: {
  kind: Kind;
  title: string;
  description?: string;
  trigger: string;
  triggerVariant?: "primary" | "secondary" | "ghost";
  values?: Values;
  hidden?: Record<string, string>;
  /** Choix supplémentaires (culture, zone, sosies) avant les champs. */
  pickers?: { name: string; label: string; options: Option[]; multiple?: boolean; value?: string | string[]; required?: boolean }[];
  canValidate: boolean;
  /** Lot 34 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
  href?: string;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  // La fenêtre se ferme (ou la page revient à la fiche) quand l'enregistrement a réussi.
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await saveEntry(prev, form);
    if (result.status === "done") {
      if (page) {
        router.push(page.back);
        router.refresh();
      } else setOpen(false);
    }
    return result;
  }, { status: "idle" });
  const editing = Boolean(hidden.id);
  const fields = FIELDS[kind].filter((f) => !(editing && f.createOnly));
  return (
    <>
      {page ? null : href ? (
        <Button asChild variant={triggerVariant} className="h-9 rounded-lg px-3 text-[13.5px]">
          <Link href={href}>
            {editing ? <Pencil aria-hidden /> : <Plus aria-hidden />}
            {trigger}
          </Link>
        </Button>
      ) : (
        <Button variant={triggerVariant} className="h-9 rounded-lg px-3 text-[13.5px]" onClick={() => setOpen(true)}>
          {editing ? <Pencil aria-hidden /> : <Plus aria-hidden />}
          {trigger}
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={title}
        description={description}
        className="max-w-2xl"
      >
        <form
          action={action}
          className={page ? "space-y-5 px-6 py-6 sm:px-8" : "max-h-[70dvh] space-y-4 overflow-y-auto px-6 py-5"}
        >
          {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
          <input type="hidden" name="kind" value={kind} />
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {pickers.map((p) =>
            p.multiple ? (
              <fieldset key={p.name} className="space-y-1.5">
                <legend className="text-[14px] font-semibold">{p.label}</legend>
                <input type="hidden" name={`${p.name}_present`} value="1" />
                <select
                  name={p.name}
                  multiple
                  defaultValue={(p.value as string[]) ?? []}
                  className="h-40 w-full rounded-lg border border-field bg-canvas px-2 py-1.5 text-[14px]"
                >
                  {p.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <p className="text-[12.5px] text-muted">Ctrl ou Cmd pour en choisir plusieurs.</p>
              </fieldset>
            ) : (
              <div key={p.name} className="space-y-1.5">
                <Label htmlFor={`${kind}-${p.name}`}>{p.label}</Label>
                <select id={`${kind}-${p.name}`} name={p.name} defaultValue={(p.value as string) ?? ""} required={p.required} className={SELECT}>
                  {p.required ? null : <option value="">Toutes les zones</option>}
                  {p.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ),
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className={cn((f.wide || f.type === "textarea") && "sm:col-span-2")}>
                <Field f={f} id={`${kind}-${f.name}`} value={values[f.name]} />
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${kind}-comment`}>
              Commentaire <span className="font-normal text-muted">(facultatif, gardé dans l&apos;historique)</span>
            </Label>
            <Input id={`${kind}-comment`} name="comment" maxLength={2000} autoComplete="off" />
          </div>
          {canValidate ? (
            <label className="flex items-start gap-2.5 rounded-lg bg-surface px-3 py-2.5 text-[14px]">
              <input type="checkbox" name="validate" className="mt-1 size-4 accent-[#184429]" />
              <span>
                <span className="font-semibold">Valider en même temps</span>
                <span className="block text-[13px] text-muted">
                  Sinon l&apos;élément sera « à valider » : modifier un élément validé le repasse à valider.
                </span>
              </span>
            </label>
          ) : null}
          <div className="sticky bottom-0 flex justify-end gap-2 bg-canvas pt-2">
            <Button type="button" variant="ghost" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
              Enregistrer
            </Button>
          </div>
        </form>
      </FormSurface>
    </>
  );
}

/** Valider, retirer ou remettre à valider un élément (le statut décide des boutons). */
export function Decisions({ kind, id, status, issuePage }: { kind: Kind; id: string; status: string; issuePage: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(decide, { status: "idle" });
  const button = (decision: string, label: string, Icon: typeof Check, tone: string) => (
    <button
      type="submit"
      name="decision"
      value={decision}
      disabled={pending}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-semibold transition-colors disabled:opacity-60",
        tone,
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </button>
  );
  return (
    <form action={action} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="issue_page" value={issuePage} />
      {status === "draft" ? button("validate", "Valider", Check, "bg-forest text-white hover:bg-brand-800") : null}
      {status !== "retired" ? button("retire", "Retirer", Undo2, "text-muted hover:bg-subtle hover:text-ink") : null}
      {status === "retired" ? button("restore", "Remettre à valider", RotateCcw, "border border-line hover:bg-subtle") : null}
      {state.status === "error" ? <span className="text-[13px] text-danger">{state.message}</span> : null}
    </form>
  );
}

export function ImportInitialButton() {
  const [state, action, pending] = useActionState<FormState>(importInitial, { status: "idle" });
  return (
    <form action={action} className="space-y-3">
      {state.message ? <Alert tone={state.status === "error" ? "danger" : "info"}>{state.message}</Alert> : null}
      <Button type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
        Charger la base initiale de la Vallée
      </Button>
    </form>
  );
}
