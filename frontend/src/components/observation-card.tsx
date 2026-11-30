import { Camera, MapPin, Sprout, UserRound } from "lucide-react";
import Link from "next/link";

import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

export type ObservationRow = components["schemas"]["ObservationList"];
export type VisitRefs = components["schemas"]["VisitReferentials"] | null;

export const SEVERITY_STYLE: Record<string, { label: string; className: string; bar: string }> = {
  high: { label: "Forte", className: "bg-danger-bg text-danger", bar: "bg-danger" },
  medium: { label: "Moyenne", className: "bg-warning-bg text-warning", bar: "bg-gold" },
  low: { label: "Faible", className: "bg-subtle text-muted", bar: "bg-line-strong" },
};

/** Référence courte et stable d'une observation, lisible à l'oral (« OBS-3F9A1C2E »). */
export const observationRef = (id: string) => `OBS-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export const labelOf = (items: { value: string; label: string }[] | undefined, v: string) =>
  items?.find((i) => i.value === v)?.label ?? v;

/** Observation en carte : photo, gravité, symptômes, parcelle, culture, auteur et date. */
export function ObservationCard({ o, refs }: { o: ObservationRow; refs: VisitRefs }) {
  const photos = o.attachments.filter((a) => a.content_type.startsWith("image/"));
  const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
  const sev = o.severity ? SEVERITY_STYLE[o.severity] : null;
  return (
    <li className="group relative flex gap-4 overflow-hidden rounded-2xl bg-canvas p-3 pr-4 shadow-card transition-shadow hover:shadow-pop">
      <span aria-hidden className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", sev?.bar ?? "bg-transparent")} />
      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-deep sm:size-28">
        {photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element -- photo privée, servie par le Web OS
          <img src={`/fichiers/${photos[0].file_id}`} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-white/40">
            <Sprout className="size-7" aria-hidden />
          </span>
        )}
        {photos.length > 1 ? (
          <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-deep/80 px-2 py-0.5 text-[11px] font-bold text-white">
            <Camera className="size-3" aria-hidden />
            {photos.length}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/observations/${o.id}`} className="text-[15.5px] font-bold text-ink after:absolute after:inset-0 hover:underline">
            {labelOf(refs?.observation_types, o.observation_type)}
          </Link>
          {sev ? <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-bold", sev.className)}>{sev.label}</span> : null}
          {o.affected_share ? <span className="text-[12.5px] font-semibold text-muted">{labelOf(refs?.affected_share, o.affected_share)}</span> : null}
        </div>
        {symptoms.length ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Symptômes">
            {symptoms.map((s) => (
              <li key={s} className="rounded-lg bg-brand-50 px-2 py-0.5 text-[12.5px] font-semibold text-forest">
                {labelOf(refs?.symptoms, s)}
              </li>
            ))}
          </ul>
        ) : null}
        {o.description ? <p className="mt-1.5 line-clamp-2 text-[13.5px] text-ink/80">{o.description}</p> : null}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            <span className="tabular font-mono text-forest">{o.parcel.agroid ?? "AgroID en attente"}</span>
            {o.parcel.name ? <span>· {o.parcel.name}</span> : null}
          </span>
          {o.crop_name ? <span>{o.crop_name}</span> : null}
          <span className="inline-flex items-center gap-1">
            <UserRound className="size-3.5" aria-hidden />
            {o.observed_by_name || "—"}
          </span>
          <span className="tabular">{formatDate(o.observed_at)}</span>
        </p>
      </div>
    </li>
  );
}

/** Symptômes les plus fréquents, en barres horizontales. */
export function SymptomBars({ items }: { items: components["schemas"]["Count"][] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (!items.length) return <p className="text-[13.5px] text-muted">Aucun symptôme relevé sur la période.</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.value}>
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="font-semibold">{i.label}</span>
            <span className="tabular font-mono text-muted">{i.count}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-subtle">
            <div className="h-full rounded-full bg-gold" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
