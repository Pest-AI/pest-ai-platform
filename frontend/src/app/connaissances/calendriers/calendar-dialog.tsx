"use client";

import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FormSurface } from "@/components/form-surface";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MONTHS, calendarErrors } from "@/lib/calendars";

import {
  type CalendarInput,
  type CalendarState,
  decideCalendar,
  saveCalendar,
} from "./actions";

const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type Choice = { code: string; label: string };
export type CalendarOptions = {
  crops: Choice[];
  zones: Choice[];
  seasons: Choice[];
  sectors: Choice[];
};

const BLANK: CalendarInput = {
  crop: "",
  zone: "vfs",
  sector: "",
  season_type: "rainy",
  sowing_start_month: 7,
  sowing_start_day: 1,
  sowing_end_month: 8,
  sowing_end_day: 31,
  harvest_min_days: 110,
  harvest_max_days: 130,
  source: "",
  notes: "",
  stages: [],
};

function num(v: string): number {
  return v === "" ? Number.NaN : Number(v);
}

function DayMonth({
  label,
  day,
  month,
  onDay,
  onMonth,
  id,
}: {
  label: string;
  day: number;
  month: number;
  onDay: (n: number) => void;
  onMonth: (n: number) => void;
  id: string;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-[13.5px] font-semibold">{label}</legend>
      <div className="grid grid-cols-[80px_minmax(0,1fr)] gap-2">
        <Input
          id={`${id}-day`}
          aria-label={`${label} : jour`}
          type="number"
          min={1}
          max={31}
          value={Number.isFinite(day) ? day : ""}
          onChange={(e) => onDay(num(e.target.value))}
        />
        <select
          aria-label={`${label} : mois`}
          value={month}
          onChange={(e) => onMonth(Number(e.target.value))}
          className={SELECT}
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

/** Création ou modification d'un calendrier ; une modification le repasse en brouillon. */
export function CalendarButton({
  options,
  value,
  page,
}: {
  options: CalendarOptions;
  value?: CalendarInput;
  /** Lot 34 : formulaire en page entière ; retour à `back` après enregistrement. */
  page?: { back: string };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const close = () => (page ? router.push(page.back) : setOpen(false));
  const [form, setForm] = useState<CalendarInput>(value ?? BLANK);
  const [result, setResult] = useState<CalendarState>({ status: "idle" });
  const [pending, start] = useTransition();
  const errors = calendarErrors(form);
  const set = (change: Partial<CalendarInput>) =>
    setForm((f) => ({ ...f, ...change }));
  const setStage = (
    i: number,
    change: Partial<CalendarInput["stages"][number]>,
  ) =>
    set({
      stages: form.stages.map((s, j) => (j === i ? { ...s, ...change } : s)),
    });

  const submit = () =>
    start(async () => {
      const r = await saveCalendar(form);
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
          aria-label="Modifier le calendrier"
        >
          <Pencil aria-hidden />
          Modifier
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden />
          Nouveau calendrier
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title={value ? "Modifier le calendrier" : "Nouveau calendrier cultural"}
        description={
          value
            ? "Enregistrer repasse le calendrier en brouillon : il faudra le valider de nouveau."
            : "Fenêtre de semis, durée jusqu'à la récolte et stades. Créé en brouillon."
        }
      >
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          {result.status === "error" ? (
            <Alert tone="danger">{result.message}</Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cal-crop">Culture</Label>
              <select
                id="cal-crop"
                value={form.crop}
                onChange={(e) => set({ crop: e.target.value })}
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
              <Label htmlFor="cal-season">Saison</Label>
              <select
                id="cal-season"
                value={form.season_type}
                onChange={(e) => set({ season_type: e.target.value })}
                className={SELECT}
              >
                {options.seasons.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-zone">Zone</Label>
              <select
                id="cal-zone"
                value={form.zone}
                onChange={(e) => set({ zone: e.target.value })}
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
              <Label htmlFor="cal-sector">Secteur</Label>
              <select
                id="cal-sector"
                value={form.sector}
                onChange={(e) => set({ sector: e.target.value })}
                className={SELECT}
              >
                <option value="">Tous les secteurs</option>
                {options.sectors.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <DayMonth
              id="start"
              label="Semis à partir du"
              day={form.sowing_start_day}
              month={form.sowing_start_month}
              onDay={(n) => set({ sowing_start_day: n })}
              onMonth={(n) => set({ sowing_start_month: n })}
            />
            <DayMonth
              id="end"
              label="Semis jusqu'au"
              day={form.sowing_end_day}
              month={form.sowing_end_month}
              onDay={(n) => set({ sowing_end_day: n })}
              onMonth={(n) => set({ sowing_end_month: n })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cal-hmin">
                Récolte, au plus tôt (jours après semis)
              </Label>
              <Input
                id="cal-hmin"
                type="number"
                min={1}
                max={400}
                value={
                  Number.isFinite(form.harvest_min_days)
                    ? form.harvest_min_days
                    : ""
                }
                onChange={(e) => set({ harvest_min_days: num(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-hmax">Au plus tard</Label>
              <Input
                id="cal-hmax"
                type="number"
                min={1}
                max={400}
                value={
                  Number.isFinite(form.harvest_max_days)
                    ? form.harvest_max_days
                    : ""
                }
                onChange={(e) => set({ harvest_max_days: num(e.target.value) })}
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[13.5px] font-semibold">
              Stades (jours après le semis)
            </legend>
            {form.stages.map((s, i) => (
              <div
                key={i}
                className="grid grid-cols-[minmax(0,1fr)_76px_76px_auto] items-center gap-2"
              >
                <Input
                  aria-label={`Stade ${i + 1} : nom`}
                  value={s.name}
                  maxLength={120}
                  placeholder="Tallage"
                  onChange={(e) => setStage(i, { name: e.target.value })}
                />
                <Input
                  aria-label={`Stade ${i + 1} : du jour`}
                  type="number"
                  min={0}
                  max={400}
                  value={Number.isFinite(s.start_day) ? s.start_day : ""}
                  onChange={(e) =>
                    setStage(i, { start_day: num(e.target.value) })
                  }
                />
                <Input
                  aria-label={`Stade ${i + 1} : au jour`}
                  type="number"
                  min={0}
                  max={400}
                  value={Number.isFinite(s.end_day) ? s.end_day : ""}
                  onChange={(e) =>
                    setStage(i, { end_day: num(e.target.value) })
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Retirer le stade ${i + 1}`}
                  onClick={() =>
                    set({ stages: form.stages.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const last = form.stages.at(-1);
                const from =
                  last && Number.isFinite(last.end_day) ? last.end_day + 1 : 0;
                set({
                  stages: [
                    ...form.stages,
                    { name: "", start_day: from, end_day: from + 20 },
                  ],
                });
              }}
            >
              <Plus aria-hidden />
              Ajouter un stade
            </Button>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="cal-source">Source</Label>
            <Input
              id="cal-source"
              value={form.source}
              maxLength={255}
              placeholder="SAED, ISRA, expérience de terrain…"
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

export function CalendarDecision({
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
  const [state, action, pending] = useActionState(decideCalendar, {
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
