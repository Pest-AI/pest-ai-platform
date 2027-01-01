"use client";

import { CalendarClock, Check, LoaderCircle, Ruler, Scale, Search, TriangleAlert, X } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { AgroIdBadge } from "@/components/agroid-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { components } from "@/lib/api/schema";
import { PLANTING_METHODS, SEED_SOURCES } from "@/lib/agriculture";
import { formatHa, formatKgFr, previewBody, UNKNOWN_VARIETY } from "@/lib/cycle-preview";
import { formatArea } from "@/lib/parcels";
import { cn } from "@/lib/utils";

import { type FormState, createCycle } from "../../campagnes/actions";
import { SELECT } from "../../campagnes/campaign-dialogs";

type Crop = { code: string; name_fr: string; varieties: { id: string; name: string }[] };
type Preview = components["schemas"]["CyclePreview"];

const frDate = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—";

/** ADR-0012 : prévisions avant d'enregistrer (date de récolte, surface libre, rendement). */
function PreviewPanel({ preview, loading }: { preview: Preview | null; loading: boolean }) {
  if (!preview && !loading) return null;
  const exceeds = preview?.area.exceeds ?? false;
  const row = (Icon: typeof Scale, title: string, sub: string, danger = false) => (
    <div className="flex items-start gap-3">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", danger ? "bg-danger-bg text-danger" : "bg-brand-50 text-brand-800")}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className={cn("text-[14px] font-semibold", danger && "text-danger")}>{title}</p>
        <p className="text-[12.5px] text-muted">{sub}</p>
      </div>
    </div>
  );
  return (
    <section aria-label="Prévisions" className={cn("space-y-3 rounded-xl border p-4", exceeds ? "border-danger" : "border-line")}>
      <p className="flex items-center gap-2 text-[13px] font-medium">
        Prévisions {loading ? <LoaderCircle className="size-3.5 animate-spin text-muted" aria-hidden /> : null}
      </p>
      {preview ? (
        <>
          {preview.area.capacity_m2 !== null
            ? exceeds
              ? row(TriangleAlert, `Surface dépassée : il reste ${formatHa(preview.area.free_m2 ?? 0)} libre`, "Réduisez la surface, ou cochez « Culture associée ».", true)
              : row(Ruler, `Surface libre : ${formatHa(preview.area.free_m2 ?? 0)} sur ${formatHa(preview.area.capacity_m2)}`, `Ce cycle : ${formatHa(preview.area.cycle_m2 ?? 0)}`)
            : null}
          {preview.harvest_forecast.date
            ? row(CalendarClock, `Récolte vers le ${frDate(preview.harvest_forecast.date)}`, `Entre le ${frDate(preview.harvest_forecast.date_from)} et le ${frDate(preview.harvest_forecast.date_to)} · ${preview.harvest_forecast.source_label}`)
            : row(CalendarClock, "Date de récolte : pas encore calculable", "Indiquez la date de semis et la variété.")}
          {preview.yield_estimate.estimate_kg
            ? row(Scale, `Rendement prévu : ${formatKgFr(preview.yield_estimate.estimate_kg)}`, `${formatKgFr(preview.yield_estimate.low_kg)} à ${formatKgFr(preview.yield_estimate.high_kg)} · ${preview.yield_estimate.basis_label}`)
            : row(Scale, "Rendement prévu : pas de référence", "Aucun rendement de référence pour cette culture, cette variété et cette zone.")}
        </>
      ) : null}
    </section>
  );
}
type Campaign = { id: string; name: string; crops: string[] };
type ParcelHit = { id: string; agroid: string | null; local_name: string };
type ParcelInfo = ParcelHit & {
  area_m2: string | null;
  operator: string | null;
  units: { id: string; code: string; name: string; area_m2: string | null }[];
};

function ParcelPicker({ value, onChange }: { value: ParcelInfo | null; onChange: (p: ParcelInfo | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ParcelHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/parcelles/localiser?q=${encodeURIComponent(q.trim())}`);
        setHits(res.ok ? ((await res.json()).results as ParcelHit[]) : []);
      } catch {
        setHits([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const pick = async (hit: ParcelHit) => {
    const res = await fetch(`/cycles/parcelle?id=${hit.id}`);
    if (res.ok) onChange((await res.json()) as ParcelInfo);
  };

  if (value) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{value.local_name || "Parcelle sans nom"}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            {value.agroid ? <AgroIdBadge code={value.agroid} /> : null}
            {value.area_m2 ? <span>{formatArea(value.area_m2)}</span> : <span>contour à relever</span>}
            {value.operator ? <span>· {value.operator}</span> : null}
          </p>
        </div>
        <button type="button" aria-label="Changer de parcelle" onClick={() => onChange(null)} className="text-muted hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    );
  }
  const shown = q.trim().length >= 2 ? hits : [];
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id="parcel-search"
        type="search"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.currentTarget.value)}
        placeholder="AgroID ou nom de la parcelle…"
        className="h-11 w-full rounded-lg border border-field bg-canvas pr-3 pl-9 text-[15px] focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none"
      />
      {q.trim().length >= 2 ? (
        <ul role="listbox" aria-label="Parcelles trouvées" className="mt-1 overflow-hidden rounded-xl border border-line bg-canvas">
          {loading && shown.length === 0 ? (
            <li className="px-3 py-2 text-[13px] text-muted">Recherche…</li>
          ) : shown.length === 0 ? (
            <li className="px-3 py-2 text-[13px] text-muted">Aucune parcelle trouvée</li>
          ) : (
            shown.map((h) => (
              <li key={h.id} role="option" aria-selected={false}>
                <button type="button" onClick={() => pick(h)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface">
                  <span className="truncate text-[14px] font-semibold">{h.local_name || "Parcelle sans nom"}</span>
                  {h.agroid ? <AgroIdBadge code={h.agroid} /> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

export function CycleForm({
  crops,
  campaigns,
  defaultCampaign,
  initialParcel,
  workspace,
}: {
  crops: Crop[];
  campaigns: Campaign[];
  defaultCampaign: string;
  initialParcel: ParcelInfo | null;
  /** Console PEST AI : espace de la coopérative ; la parcelle est alors fixée (ADR-0011). */
  workspace?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createCycle, { status: "idle" });
  const [parcel, setParcel] = useState<ParcelInfo | null>(initialParcel);
  const [crop, setCrop] = useState("");
  const [started, setStarted] = useState(false);
  const [campaign, setCampaign] = useState(defaultCampaign);
  const [variety, setVariety] = useState("");
  const [shared, setShared] = useState(false);
  const [dates, setDates] = useState({ sowing: "", planned: "", harvest: "" });
  const [area, setArea] = useState("");
  const [unit, setUnit] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const varieties = crops.find((c) => c.code === crop)?.varieties ?? [];
  const body = previewBody({
    parcel: parcel?.id ?? "",
    crop,
    variety,
    hasVarieties: varieties.length > 0,
    unit,
    campaign,
    started,
    sowing: dates.sowing,
    planned: dates.planned,
    harvest: dates.harvest,
    area,
    intercropped: shared,
  });
  const bodyKey = JSON.stringify(body);
  useEffect(() => {
    if (!parcel || !crop || workspace) return; // console : pas de prévisions
    let alive = true;
    const timer = setTimeout(async () => {
      setPreviewing(true);
      try {
        const res = await fetch("/cycles/previsions", { method: "POST", headers: { "Content-Type": "application/json" }, body: bodyKey });
        if (alive) setPreview(res.ok ? ((await res.json()) as Preview) : null);
      } catch {
        if (alive) setPreview(null);
      } finally {
        if (alive) setPreviewing(false);
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [parcel, crop, workspace, bodyKey]);
  const shownPreview = parcel && crop && !workspace ? preview : null;
  const needsVariety = varieties.length > 0 && !variety;
  // Lot 22 : seules les spéculations de la campagne choisie (toutes si elle n'en a pas).
  const planned = campaigns.find((c) => c.id === campaign)?.crops ?? [];
  const offered = planned.length ? crops.filter((c) => planned.includes(c.code)) : crops;
  const chooseCampaign = (next: string) => {
    setCampaign(next);
    const allowed = campaigns.find((c) => c.id === next)?.crops ?? [];
    if (crop && allowed.length && !allowed.includes(crop)) setCrop("");
  };

  return (
    <form action={action} className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <input type="hidden" name="parcel" value={parcel?.id ?? ""} />
      {workspace ? <input type="hidden" name="workspace" value={workspace} /> : null}
      <input type="hidden" name="status" value={started ? "in_progress" : "planned"} />
      <div className="space-y-5 rounded-2xl bg-canvas p-5 shadow-card">
        <div className="space-y-1.5">
          <Label htmlFor="parcel-search">Parcelle</Label>
          {workspace && parcel ? (
            <p className="rounded-xl bg-surface px-3 py-2.5 text-[14px]">
              <span className="font-semibold">{parcel.local_name || "Parcelle sans nom"}</span>
              <span className="font-mono text-[12.5px] text-muted"> · {parcel.agroid ?? "AgroID en attente"}</span>
            </p>
          ) : (
            <ParcelPicker value={parcel} onChange={setParcel} />
          )}
        </div>
        {parcel && parcel.units.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor="unit">
              Unité de culture <span className="font-normal text-muted">(facultatif)</span>
            </Label>
            <select id="unit" name="cultivation_unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={SELECT}>
              <option value="">Toute la parcelle</option>
              {parcel.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code}
                  {u.name ? ` — ${u.name}` : ""}
                  {u.area_m2 ? ` (${formatArea(u.area_m2)})` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <fieldset>
          <legend className="text-[13px] font-medium">Culture</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {offered.map((c) => (
              <label
                key={c.code}
                className="flex h-11 cursor-pointer items-center justify-center rounded-lg border border-line text-[14px] font-medium hover:bg-surface has-[:checked]:border-brand-800 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800"
              >
                <input
                  type="radio"
                  name="declared_crop"
                  value={c.code}
                  required
                  checked={crop === c.code}
                  onChange={() => {
                    setCrop(c.code);
                    setVariety("");
                  }}
                  className="sr-only"
                />
                {c.name_fr}
              </label>
            ))}
          </div>
        </fieldset>
        {varieties.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor="variety">Variété</Label>
            <select id="variety" name="variety" required value={variety} onChange={(e) => setVariety(e.target.value)} className={SELECT}>
              <option value="" disabled>
                Choisir la variété…
              </option>
              {varieties.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
              <option value={UNKNOWN_VARIETY}>Locale / inconnue</option>
            </select>
            <p className="text-[12px] text-muted">Elle sert à prévoir la date de récolte et le rendement.</p>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="campaign">Campagne</Label>
          <select id="campaign" name="campaign" value={campaign} onChange={(e) => chooseCampaign(e.target.value)} className={SELECT}>
            <option value="">Hors campagne</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-fit space-y-4 rounded-2xl bg-canvas p-5 shadow-card lg:sticky lg:top-5">
        <fieldset>
          <legend className="text-[13px] font-medium">Où en est la culture ?</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[
              [false, "À venir"],
              [true, "Déjà semée"],
            ].map(([value, text]) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={started === value}
                onClick={() => setStarted(value as boolean)}
                className={cn(
                  "h-10 rounded-lg border text-[14px] font-medium",
                  started === value ? "border-brand-800 bg-brand-50 text-brand-800" : "border-line hover:bg-surface",
                )}
              >
                {text as string}
              </button>
            ))}
          </div>
        </fieldset>
        {started ? (
          <div className="space-y-1.5">
            <Label htmlFor="sowing">Date de semis</Label>
            <Input id="sowing" name="sowing_date" type="date" value={dates.sowing} onChange={(e) => setDates((d) => ({ ...d, sowing: e.target.value }))} />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="planned">
              Semis prévu <span className="font-normal text-muted">(facultatif)</span>
            </Label>
            <Input id="planned" name="planned_sowing_date" type="date" value={dates.planned} onChange={(e) => setDates((d) => ({ ...d, planned: e.target.value }))} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="harvest">
            Récolte prévue <span className="font-normal text-muted">(vide : calculée)</span>
          </Label>
          <Input id="harvest" name="expected_harvest_date" type="date" value={dates.harvest} onChange={(e) => setDates((d) => ({ ...d, harvest: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="area">
            Surface cultivée en m² <span className="font-normal text-muted">(vide : toute la parcelle)</span>
          </Label>
          <Input
            id="area"
            name="declared_area_m2"
            inputMode="decimal"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder={parcel?.area_m2 ? `parcelle : ${Math.round(Number(parcel.area_m2))} m²` : "ex. 5000"}
          />
        </div>
        <label className="flex items-start gap-2.5 text-[14px]">
          <input type="checkbox" name="intercropped" checked={shared} onChange={(e) => setShared(e.target.checked)} className="mt-1 size-4 accent-brand-800" />
          <span>
            <span className="font-medium">Culture associée</span>
            <span className="block text-[12.5px] text-muted">Elle partage la surface d&apos;un autre cycle en cours : la surface n&apos;est pas contrôlée.</span>
          </span>
        </label>
        <PreviewPanel preview={shownPreview} loading={previewing && Boolean(shownPreview ?? (parcel && crop))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="seed_source">
              Semence <span className="font-normal text-muted">(facultatif)</span>
            </Label>
            <select id="seed_source" name="seed_source" defaultValue="" className={SELECT}>
              <option value="">Non renseignée</option>
              {Object.entries(SEED_SOURCES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="planting_method">
              Implantation <span className="font-normal text-muted">(facultatif)</span>
            </Label>
            <select id="planting_method" name="planting_method" defaultValue="" className={SELECT}>
              <option value="">Non renseignée</option>
              {Object.entries(PLANTING_METHODS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="previous">
            Saison précédente <span className="font-normal text-muted">(facultatif)</span>
          </Label>
          <select id="previous" name="previous" defaultValue="" className={SELECT}>
            <option value="">Non renseignée</option>
            <option value="fallow">Jachère</option>
            {crops.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name_fr}
              </option>
            ))}
          </select>
        </div>
        {parcel && !parcel.operator ? (
          <p className="text-[12px] leading-5 text-muted">
            Aucun exploitant principal sur cette parcelle : le cycle sera enregistré sans exploitant.
          </p>
        ) : null}
        {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
        <Button type="submit" disabled={pending || !parcel || !crop || needsVariety || (shownPreview?.area.exceeds ?? false)} className="h-10 w-full rounded-xl">
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          Enregistrer le cycle
        </Button>
      </div>
    </form>
  );
}
