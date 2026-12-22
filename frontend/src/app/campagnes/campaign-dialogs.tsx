"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, LoaderCircle } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { FormSurface } from "@/components/form-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CAMPAIGN_NEXT,
  SEASONS,
  SEASON_START,
  campaignName,
} from "@/lib/agriculture";

import type { components } from "@/lib/api/schema";

import {
  type FormState,
  changeCampaignStatus,
  createCampaign,
  createFromReference,
  updateSpeculations,
} from "./actions";

export const SELECT =
  "h-11 w-full rounded-lg border border-field bg-canvas px-3 text-[15px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

export type CropOption = { code: string; name: string };

/** Spéculations : une case par culture active ; aucune cochée = toutes les cultures. */
function CropChecks({
  crops,
  selected,
}: {
  crops: CropOption[];
  selected?: string[];
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[14px] font-medium">Spéculations</legend>
      <div className="flex flex-wrap gap-2">
        {crops.map((c) => (
          <label
            key={c.code}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-field bg-canvas px-3 py-1.5 text-[14px] has-[:checked]:border-forest has-[:checked]:bg-brand-50 has-[:checked]:font-semibold"
          >
            <input
              type="checkbox"
              name="crops"
              value={c.code}
              defaultChecked={selected?.includes(c.code)}
              className="accent-[var(--color-forest)]"
            />
            {c.name}
          </label>
        ))}
      </div>
      <p className="text-[12px] text-muted">
        Les cycles de la campagne ne pourront porter que sur ces cultures.
        Aucune case cochée : toutes les cultures.
      </p>
    </fieldset>
  );
}

type Options = components["schemas"]["CampaignOptions"];
type Window = { state: string; label: string; advice: string };

const WINDOW_TONE: Record<string, string> = {
  upcoming: "bg-surface",
  open: "bg-brand-50 text-forest",
  late: "bg-warning-bg text-warning",
  too_late: "bg-danger/10 text-danger",
  past: "bg-surface text-muted",
};

function WindowNote({ window }: { window: Window }) {
  return (
    <p
      className={`mt-2 rounded-lg px-3 py-2 text-[12.5px] ${WINDOW_TONE[window.state] ?? "bg-surface"}`}
    >
      <span className="font-bold">{window.label}.</span> {window.advice}
    </p>
  );
}

const DAY = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const day = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

/**
 * Nouvelle campagne (lot 22, revu au lot 24H). D'abord les campagnes types publiées par PEST AI
 * pour la zone de la coopérative (un clic crée la campagne, dates et spéculations héritées) ;
 * sinon une campagne libre, dont le calendrier cultural de la zone remplit les dates. L'état du
 * jour (« En retard de 12 jours, encore possible… ») aide à décider s'il vaut la peine d'enrôler.
 */
export function NewCampaignButton({
  crops,
  page,
  href,
}: {
  crops: CropOption[];
  /** Lot 35-39 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35-39 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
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
    createCampaign,
    { status: "idle" },
  );
  const [refState, refAction, refPending] = useActionState<FormState, FormData>(
    createFromReference,
    {
      status: "idle",
    },
  );
  const now = new Date().getFullYear();
  const years = [now - 1, now, now + 1, now + 2];
  const [season, setSeason] = useState("rainy");
  const [year, setYear] = useState(now);
  const startOf = (s: string, y: number) =>
    SEASON_START[s] ? `${y}-${SEASON_START[s]}` : "";
  const [start, setStart] = useState(startOf("rainy", now));
  const [end, setEnd] = useState("");
  const [chosenCrops, setChosenCrops] = useState<string[]>([]);
  const [fromCalendar, setFromCalendar] = useState<{
    key: string;
    window: Window;
  } | null>(null);
  const [options, setOptions] = useState<{
    year: number;
    data: Options | null;
  } | null>(null);
  const pick = (s: string, y: number) => {
    setSeason(s);
    setYear(y);
    setStart(startOf(s, y));
    setEnd("");
    setFromCalendar(null);
  };

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch(`/campagnes/options?year=${year}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => (r.ok ? (r.json() as Promise<Options>) : null))
      .then((data) => setOptions({ year, data }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [open, year]);

  const data = options?.year === year ? options.data : null;
  const loading = open && options?.year !== year;
  const refs = data?.references ?? [];
  const calendar = (data?.calendar ?? []).filter(
    (p) => p.window.state !== "past",
  );

  return (
    <>
      {page ? null : href ? (
        <Button asChild className="h-10 rounded-xl">
          <Link href={href}>
            <CalendarPlus aria-hidden />
            Nouvelle campagne
          </Link>
        </Button>
      ) : (
        <Button className="h-10 rounded-xl" onClick={() => setOpen(true)}>
          <CalendarPlus aria-hidden />
          Nouvelle campagne
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Nouvelle campagne"
        description="Une campagne regroupe les cycles de culture d'une saison."
      >
        <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold">Année</span>
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => pick(season, y)}
                aria-pressed={y === year}
                className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${y === year ? "border-forest bg-forest text-white" : "border-field"}`}
              >
                {y}
              </button>
            ))}
            {loading ? (
              <LoaderCircle
                className="size-4 animate-spin text-muted"
                aria-hidden
              />
            ) : null}
          </div>

          {data?.under_contract ? (
            <p className="rounded-lg bg-surface px-3 py-2 text-[12.5px] text-muted">
              Chaque campagne doit être couverte par votre contrat avec PEST AI.
              Sinon, la création est refusée (« Contrat à renouveler ») :
              contactez PEST AI.
            </p>
          ) : null}

          <section aria-label="Campagnes types de PEST AI">
            <h3 className="text-[15px] font-bold">
              Campagnes types de PEST AI
              {data?.zone ? `, ${data.zone.name}` : ""}
            </h3>
            {refState.status === "error" ? (
              <Alert tone="danger" className="mt-2">
                {refState.message}
              </Alert>
            ) : null}
            {!data?.zone && !loading ? (
              <p className="mt-1 text-[13px] text-muted">
                La zone agroécologique de la coopérative n’est pas encore fixée
                : PEST AI la renseigne.
              </p>
            ) : refs.length ? (
              <ul className="mt-2 space-y-2">
                {refs.map(({ reference: r, taken }) => (
                  <li key={r.id} className="rounded-xl border border-line p-3">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-[12.5px] text-muted">
                      {r.crop_details.map((c) => c.name).join(", ")} · semis du{" "}
                      {day(r.sowing_start)} au {day(r.sowing_end)}
                    </p>
                    <WindowNote window={r.window} />
                    <form action={refAction} className="mt-2">
                      <input type="hidden" name="reference" value={r.id} />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={taken || refPending}
                      >
                        {refPending ? (
                          <LoaderCircle className="animate-spin" aria-hidden />
                        ) : null}
                        {taken
                          ? "Déjà utilisée"
                          : "Utiliser cette campagne type"}
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : !loading ? (
              <p className="mt-1 text-[13px] text-muted">
                Aucune campagne type publiée pour {year}.
              </p>
            ) : null}
          </section>

          <form action={action} className="space-y-4 border-t border-line pt-4">
            <h3 className="text-[15px] font-bold">Ou une campagne libre</h3>
            {state.status === "error" ? (
              <Alert tone="danger">{state.message}</Alert>
            ) : null}
            {calendar.length ? (
              <div>
                <p className="text-[12.5px] text-muted">
                  D’après le calendrier cultural de la zone (remplit les dates)
                  :
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {calendar.map((p) => (
                    <button
                      key={p.calendar}
                      type="button"
                      onClick={() => {
                        setSeason(p.season_type);
                        setStart(p.start_date);
                        setEnd(p.end_date);
                        setChosenCrops([p.crop.code]);
                        setFromCalendar({ key: p.calendar, window: p.window });
                      }}
                      aria-pressed={fromCalendar?.key === p.calendar}
                      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold ${fromCalendar?.key === p.calendar ? "border-forest bg-brand-50" : "border-field"}`}
                    >
                      {p.crop.name}, {p.season_label.toLowerCase()}
                    </button>
                  ))}
                </div>
                {fromCalendar ? (
                  <WindowNote window={fromCalendar.window} />
                ) : null}
              </div>
            ) : null}
            <input type="hidden" name="year" value={year} />
            <div className="space-y-1.5">
              <Label htmlFor="c-season">Saison</Label>
              <select
                id="c-season"
                name="season_type"
                value={season}
                onChange={(e) => pick(e.target.value, year)}
                className={SELECT}
              >
                {Object.entries(SEASONS).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-lg bg-surface px-4 py-3">
              <p className="text-[12px] text-muted">Nom de la campagne</p>
              <p className="font-display text-[17px] font-semibold">
                {campaignName(season, year)}
              </p>
            </div>
            <CropChecks
              key={chosenCrops.join("|")}
              crops={crops}
              selected={chosenCrops}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="c-start">Début</Label>
                <Input
                  id="c-start"
                  name="start_date"
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-end">
                  Fin{" "}
                  <span className="font-normal text-muted">(facultatif)</span>
                </Label>
                <Input
                  id="c-end"
                  name="end_date"
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="ghost" onClick={close}>
                Annuler
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <LoaderCircle className="animate-spin" aria-hidden />
                ) : null}
                Créer la campagne
              </Button>
            </div>
          </form>
        </div>
      </FormSurface>
    </>
  );
}

/** Changer les spéculations d'une campagne (lot 22). */
export function SpeculationsButton({
  campaignId,
  crops,
  selected,
  page,
  href,
}: {
  campaignId: string;
  crops: CropOption[];
  selected: string[];
  /** Lot 35-39 : formulaire en page entière ; retour à `back` après enregistrement ou Annuler. */
  page?: { back: string };
  /** Lot 35-39 : le bouton mène à la page du formulaire au lieu d'ouvrir une fenêtre. */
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
      const result = await updateSpeculations(prev, form);
      if (result.status === "done") close();
      return result;
    },
    { status: "idle" },
  );
  return (
    <>
      {page ? null : href ? (
        <Button asChild variant="secondary" className="h-10 rounded-xl">
          <Link href={href}>Spéculations</Link>
        </Button>
      ) : (
        <Button
          variant="secondary"
          className="h-10 rounded-xl"
          onClick={() => setOpen(true)}
        >
          Spéculations
        </Button>
      )}
      <FormSurface
        page={Boolean(page)}
        open={open || Boolean(page)}
        onClose={close}
        title="Spéculations de la campagne"
        description="Les cultures suivies pendant cette campagne."
      >
        <form action={action} className="space-y-4 px-6 py-5">
          {state.status === "error" ? (
            <Alert tone="danger">{state.message}</Alert>
          ) : null}
          <input type="hidden" name="campaign_id" value={campaignId} />
          <CropChecks crops={crops} selected={selected} />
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

/** Boutons de changement de statut d'une campagne (planned → active → closed). */
export function CampaignStatusActions({
  campaignId,
  status,
}: {
  campaignId: string;
  status: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    changeCampaignStatus,
    { status: "idle" },
  );
  const next = CAMPAIGN_NEXT[status] ?? [];
  if (next.length === 0) return null;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="campaign_id" value={campaignId} />
      {next.map((n) => (
        <Button
          key={n.status}
          type="submit"
          name="status"
          value={n.status}
          variant={n.status === "closed" ? "secondary" : "primary"}
          disabled={pending}
          className="h-10 rounded-xl"
          onClick={(e) => {
            if (
              n.status === "closed" &&
              !window.confirm(
                "Clôturer la campagne ? Elle ne se modifiera plus et n'acceptera plus de cycle.",
              )
            ) {
              e.preventDefault();
            }
          }}
        >
          {n.label}
        </Button>
      ))}
      {state.status === "error" ? (
        <span className="text-[13px] text-danger">{state.message}</span>
      ) : null}
    </form>
  );
}
