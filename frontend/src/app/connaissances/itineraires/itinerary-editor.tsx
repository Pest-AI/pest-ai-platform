"use client";

import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import {
  type EditableStep,
  offsetLabel,
  sortSteps,
  stepErrors,
} from "@/lib/itineraries";

import {
  type ItineraryState,
  createItinerary,
  decide,
  saveHeader,
  saveSteps,
} from "./actions";

const IDLE: ItineraryState = { status: "idle" };
const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";
const AREA =
  "w-full rounded-lg border border-field bg-canvas px-3 py-2 text-[14px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Choice = { code: string; label: string };
export type Options = {
  crops: Choice[];
  zones: Choice[];
  seasons: Choice[];
  kinds: Choice[];
  anchors: Choice[];
};
export type HeaderValue = {
  id?: string;
  name: string;
  crop: string;
  zone: string;
  season_type: string;
  summary: string;
  source: string;
};

function HeaderFields({
  value,
  options,
}: {
  value: HeaderValue;
  options: Options;
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="it-name">Nom</Label>
        <Input
          id="it-name"
          name="name"
          required
          maxLength={150}
          defaultValue={value.name}
          placeholder="Riz irrigué, hivernage, Vallée"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="it-crop">Culture</Label>
          <select
            id="it-crop"
            name="crop"
            required
            defaultValue={value.crop}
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
        <div className="space-y-1.5">
          <Label htmlFor="it-zone">Zone</Label>
          <select
            id="it-zone"
            name="zone"
            defaultValue={value.zone}
            className={SELECT}
          >
            <option value="">Toutes les zones</option>
            {options.zones.map((z) => (
              <option key={z.code} value={z.code}>
                {z.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="it-season">Saison</Label>
          <select
            id="it-season"
            name="season_type"
            defaultValue={value.season_type}
            className={SELECT}
          >
            <option value="">Toutes les saisons</option>
            {options.seasons.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="it-source">Source</Label>
        <Input
          id="it-source"
          name="source"
          maxLength={255}
          defaultValue={value.source}
          placeholder="SAED 2024, ISRA, expérience de terrain…"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="it-summary">En bref (facultatif)</Label>
        <textarea
          id="it-summary"
          name="summary"
          rows={3}
          defaultValue={value.summary}
          className={AREA}
        />
      </div>
    </>
  );
}

function Footer({
  pending,
  label,
  onCancel,
}: {
  pending: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-line pt-4">
      <Button type="button" variant="ghost" onClick={onCancel}>
        Annuler
      </Button>
      <Button type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
        {label}
      </Button>
    </div>
  );
}

/** Lot 34 : création d'un itinéraire en page entière (en-tête, puis les étapes sur sa fiche). */
export function NewItineraryForm({ options }: { options: Options }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(createItinerary, IDLE);
  return (
    <form
      action={action}
      className="mx-auto mt-6 max-w-3xl space-y-4 rounded-2xl border border-line bg-canvas px-6 py-6 shadow-sm sm:px-8"
    >
      {state.status === "error" ? (
        <Alert tone="danger">{state.message}</Alert>
      ) : null}
      <HeaderFields
        value={{
          name: "",
          crop: "",
          zone: "",
          season_type: "",
          summary: "",
          source: "",
        }}
        options={options}
      />
      <Footer
        pending={pending}
        label="Créer le brouillon"
        onCancel={() => router.push("/connaissances/itineraires")}
      />
    </form>
  );
}

export function HeaderButton({
  value,
  options,
}: {
  value: HeaderValue;
  options: Options;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    async (prev: ItineraryState, form: FormData) => {
      const result = await saveHeader(prev, form);
      if (result.status === "done") setOpen(false);
      return result;
    },
    IDLE,
  );
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Modifier
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Itinéraire">
        <form action={action} className="space-y-4 px-6 py-5">
          <input type="hidden" name="id" value={value.id} />
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <HeaderFields value={value} options={options} />
          <Footer
            pending={pending}
            label="Enregistrer"
            onCancel={() => setOpen(false)}
          />
        </form>
      </Modal>
    </>
  );
}

export function DecisionButton({
  id,
  decision,
  label,
  confirm,
  variant = "primary",
  disabled,
}: {
  id: string;
  decision: "validate" | "retire" | "new-version";
  label: string;
  confirm?: string;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState(decide, IDLE);
  return (
    <form action={action} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={pending || disabled}
        onClick={(e) => {
          if (confirm && !window.confirm(confirm)) e.preventDefault();
        }}
      >
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
        {label}
      </Button>
      {state.status === "error" ? (
        <span className="max-w-xs text-right text-[12.5px] text-danger">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

let counter = 0;
const newKey = () => `n${Date.now()}-${counter++}`;

const BLANK: Omit<EditableStep, "key"> = {
  title: "",
  instructions: "",
  kind: "other",
  anchor: "sowing",
  day_offset: 0,
  window_days: 3,
  is_key: false,
  watch: false,
  inputs: "",
};

/** Éditeur des étapes d'un brouillon : tout est envoyé d'un coup, dans l'ordre affiché. */
export function StepsEditor({
  id,
  initial,
  options,
  canValidate = false,
}: {
  id: string;
  initial: EditableStep[];
  options: Options;
  /** Lot 30B : seul un agronome principal (ou la console) valide. */
  canValidate?: boolean;
}) {
  const [steps, setSteps] = useState<EditableStep[]>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [result, setResult] = useState<ItineraryState>(IDLE);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(steps) !== saved;
  const errors = useMemo(() => stepErrors(steps), [steps]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (key: string, change: Partial<EditableStep>) =>
    setSteps((all) =>
      all.map((s) => (s.key === key ? { ...s, ...change } : s)),
    );
  const move = (i: number, d: number) =>
    setSteps((all) => {
      const next = [...all];
      const j = i + d;
      const a = next[i];
      const b = next[j];
      if (!a || !b) return all;
      next[i] = b;
      next[j] = a;
      return next;
    });

  const save = () =>
    start(async () => {
      const r = await saveSteps(
        id,
        steps.map((s) => ({
          title: s.title,
          instructions: s.instructions,
          kind: s.kind,
          anchor: s.anchor,
          day_offset: s.day_offset,
          window_days: s.window_days,
          is_key: s.is_key,
          watch: s.watch,
          inputs: s.inputs,
        })),
      );
      setResult(r);
      if (r.status === "done") setSaved(JSON.stringify(steps));
    });

  return (
    <section aria-label="Étapes">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold">
          Étapes{" "}
          <span className="font-normal text-muted">· {steps.length}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSteps((all) => sortSteps(all))}
            disabled={steps.length < 2}
          >
            <CalendarRange aria-hidden />
            Ranger par date
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setSteps((all) => [...all, { key: newKey(), ...BLANK }])
            }
          >
            <Plus aria-hidden />
            Ajouter une étape
          </Button>
        </div>
      </div>

      {steps.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line-strong bg-canvas px-5 py-8 text-center text-[14px] text-muted">
          Aucune étape. Ajoutez la préparation du sol, le semis, les apports,
          l&apos;irrigation, le désherbage, la récolte… Chaque étape est datée
          par rapport au semis ou au repiquage.
        </p>
      ) : (
        <ol className="space-y-3">
          {steps.map((s, i) => {
            const phyto = s.kind === "phytosanitary";
            return (
              <li
                key={s.key}
                className="rounded-2xl border border-line bg-canvas p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="tabular mt-2.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[13px] font-bold text-forest">
                    {i + 1}
                  </span>
                  <div className="grid min-w-0 flex-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                    <div className="space-y-1.5">
                      <Label htmlFor={`t-${s.key}`}>Étape</Label>
                      <Input
                        id={`t-${s.key}`}
                        value={s.title}
                        maxLength={150}
                        onChange={(e) =>
                          patch(s.key, { title: e.target.value })
                        }
                        placeholder="Premier apport d'urée"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`k-${s.key}`}>Type</Label>
                      <select
                        id={`k-${s.key}`}
                        value={s.kind}
                        onChange={(e) =>
                          patch(s.key, {
                            kind: e.target.value,
                            inputs:
                              e.target.value === "phytosanitary"
                                ? ""
                                : s.inputs,
                          })
                        }
                        className={SELECT}
                      >
                        {options.kinds.map((k) => (
                          <option key={k.code} value={k.code}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] gap-3 md:col-span-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={`d-${s.key}`}>Jour</Label>
                        <Input
                          id={`d-${s.key}`}
                          type="number"
                          inputMode="numeric"
                          min={-120}
                          max={365}
                          value={
                            Number.isFinite(s.day_offset) ? s.day_offset : ""
                          }
                          onChange={(e) =>
                            patch(s.key, {
                              day_offset:
                                e.target.value === ""
                                  ? Number.NaN
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`a-${s.key}`}>Par rapport au</Label>
                        <select
                          id={`a-${s.key}`}
                          value={s.anchor}
                          onChange={(e) =>
                            patch(s.key, { anchor: e.target.value })
                          }
                          className={SELECT}
                        >
                          {options.anchors.map((a) => (
                            <option key={a.code} value={a.code}>
                              {a.label.toLowerCase()}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`w-${s.key}`}>
                          Tolérance (± jours)
                        </Label>
                        <Input
                          id={`w-${s.key}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={60}
                          value={
                            Number.isFinite(s.window_days) ? s.window_days : ""
                          }
                          onChange={(e) =>
                            patch(s.key, {
                              window_days:
                                e.target.value === ""
                                  ? Number.NaN
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </div>
                      <p className="col-span-3 -mt-1 text-[12.5px] text-muted">
                        {Number.isFinite(s.day_offset)
                          ? offsetLabel(s.day_offset, s.anchor)
                          : "—"}
                      </p>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor={`i-${s.key}`}>
                        Intrants et doses (facultatif)
                      </Label>
                      <Input
                        id={`i-${s.key}`}
                        value={s.inputs}
                        maxLength={255}
                        disabled={phyto}
                        onChange={(e) =>
                          patch(s.key, { inputs: e.target.value })
                        }
                        placeholder={
                          phyto
                            ? "Le produit vient de la décision de l'agronome"
                            : "Urée 100 kg/ha"
                        }
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor={`n-${s.key}`}>
                        Comment faire (facultatif)
                      </Label>
                      <textarea
                        id={`n-${s.key}`}
                        rows={2}
                        value={s.instructions}
                        onChange={(e) =>
                          patch(s.key, { instructions: e.target.value })
                        }
                        className={AREA}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-[14px] md:col-span-2">
                      <input
                        type="checkbox"
                        checked={s.is_key}
                        onChange={(e) =>
                          patch(s.key, { is_key: e.target.checked })
                        }
                        className="size-4 accent-[var(--color-forest)]"
                      />
                      Étape clé : un retard est signalé à la coopérative et à
                      l&apos;agronome
                    </label>
                    <label className="flex items-center gap-2 text-[14px] md:col-span-2">
                      <input
                        type="checkbox"
                        checked={s.watch}
                        onChange={(e) =>
                          patch(s.key, { watch: e.target.checked })
                        }
                        className="size-4 accent-[var(--color-forest)]"
                      />
                      À surveiller : le producteur peut demander un diagnostic
                      photo quelques jours avant et après cette étape
                    </label>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Monter l'étape ${i + 1}`}
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Descendre l'étape ${i + 1}`}
                      onClick={() => move(i, 1)}
                      disabled={i === steps.length - 1}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Retirer l'étape ${i + 1}`}
                      onClick={() =>
                        setSteps((all) => all.filter((x) => x.key !== s.key))
                      }
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="sticky bottom-3 mt-4 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-line bg-canvas/95 px-4 py-3 shadow-sm backdrop-blur">
        {errors.length ? (
          <span className="mr-auto text-[13px] text-danger">{errors[0]}</span>
        ) : result.status === "error" ? (
          <span className="mr-auto text-[13px] text-danger">
            {result.message}
          </span>
        ) : dirty ? (
          <span className="mr-auto text-[13px] text-[#8a5a00]">
            Modifications non enregistrées
          </span>
        ) : result.status === "done" ? (
          <span className="mr-auto text-[13px] text-success">
            Étapes enregistrées.
          </span>
        ) : null}
        <Button
          onClick={save}
          disabled={pending || !dirty || errors.length > 0}
        >
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Save aria-hidden />
          )}
          Enregistrer les étapes
        </Button>
        {canValidate ? (
          <DecisionButton
            id={id}
            decision="validate"
            label="Valider l'itinéraire"
            variant="secondary"
            disabled={dirty || steps.length === 0 || errors.length > 0}
            confirm="Valider cet itinéraire ? Il sera proposé aux cycles de cette culture et ne pourra plus être modifié (une nouvelle version restera possible)."
          />
        ) : (
          <span className="text-[13px] text-muted">
            Un agronome principal validera cet itinéraire.
          </span>
        )}
      </div>
    </section>
  );
}
