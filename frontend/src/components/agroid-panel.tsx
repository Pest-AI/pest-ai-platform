"use client";

import { Activity, ArrowRight, CalendarClock, Eye, Layers, Loader2, Printer, TriangleAlert, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AgroIdBadge } from "@/components/agroid-badge";
import { FOLLOW_STATES, type FollowInfo } from "@/lib/field-map";
import { formatArea } from "@/lib/parcels";
import { cn } from "@/lib/utils";
import { type VegetationInfo, formatIndex, shortDate as vegDate } from "@/lib/vegetation";

/**
 * Panneau AgroID de la carte (lot 23B, maquette « Carte · panneau AgroID ») : la parcelle
 * sélectionnée s'ouvre à droite, sans quitter la carte.
 */

type Details = {
  operator: { id: string | null; name: string } | null;
  commune: string;
  visit_count: number;
  last_visit_at: string | null;
  diagnostics: { id: string; status: string; status_label: string; crop: string | null; created_at: string }[];
};

export type PanelParcel = { id: string; agroid: string | null; local_name: string; area_m2: string };

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const shortDate = (value: string | null) => (value ? DATE.format(new Date(value)) : "");

function dueLabel(due: string | null, state: string) {
  if (!due) return "Non datée";
  const days = Math.round((new Date(due).getTime() - Date.now()) / 86_400_000);
  if (state === "late" || days < 0) return `En retard depuis le ${shortDate(due)}`;
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return "Demain";
  return `Le ${shortDate(due)}`;
}

export function AgroIdPanel({
  parcel,
  follow,
  vegetation,
  onClose,
  className,
}: {
  parcel: PanelParcel;
  follow: FollowInfo | null;
  /** Lot 44B : dernière image satellite fiable (undefined : couche non proposée). */
  vegetation?: VegetationInfo | null;
  onClose: () => void;
  className?: string;
}) {
  // Détails chargés à la sélection ; la clé de l'état suit la parcelle (pas de remise à zéro à la main).
  const [loaded, setLoaded] = useState<{ id: string; details: Details | null } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/carte/parcelle?id=${parcel.id}`, { signal: controller.signal, cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Details>) : null))
      .then((details) => setLoaded({ id: parcel.id, details }))
      .catch((error: Error) => {
        if (error.name !== "AbortError") setLoaded({ id: parcel.id, details: null });
      });
    return () => controller.abort();
  }, [parcel.id]);
  const details = loaded?.id === parcel.id ? loaded.details : undefined;

  const state = FOLLOW_STATES[follow?.state ?? "no_cycle"];
  const progress = follow && follow.total ? Math.round((follow.done / follow.total) * 100) : 0;
  const segments = follow?.total ? Math.min(follow.total, 10) : 0;
  const filled = follow?.total ? Math.round((follow.done / follow.total) * segments) : 0;

  return (
    <aside
      aria-label={`Parcelle ${parcel.agroid ?? parcel.local_name}`}
      className={cn("flex flex-col overflow-hidden rounded-[26px] bg-canvas shadow-pop", className)}
    >
      <div className="rounded-b-[26px] bg-forest px-5 pt-4 pb-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <AgroIdBadge code={parcel.agroid} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau"
            className="grid size-8 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <h2 className="mt-2 truncate text-[24px] leading-8 font-bold text-white">{parcel.local_name || "Parcelle sans nom"}</h2>
        <p className="mt-0.5 truncate text-[13px] text-brand-200">
          {[details?.operator?.name || follow?.operator, details?.commune, parcel.area_m2 ? formatArea(parcel.area_m2) : ""]
            .filter(Boolean)
            .join(", ") || (details === undefined ? "Chargement…" : "")}
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="flex items-center gap-4">
          <div
            className="grid size-16 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(${state.color} ${progress * 3.6}deg, #e8efe8 0deg)` }}
            aria-label={follow?.total ? `${progress} % des étapes faites` : undefined}
          >
            <span className="tabular grid size-12 place-items-center rounded-full bg-canvas font-mono text-[14px] font-semibold text-forest">
              {follow?.total ? `${progress}%` : "–"}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-[19px] font-bold">{follow?.crop || "Aucune culture en cours"}</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] text-muted">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: state.color }} aria-hidden />
              {follow?.stage ? `${follow.stage} · ` : ""}
              {state.label}
            </p>
          </div>
        </div>

        {segments ? (
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: segments }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-2 flex-1 rounded-full",
                  i < filled ? "bg-leaf" : i === filled ? (follow?.late ? "bg-gold" : "bg-brand-200") : "bg-subtle",
                )}
              />
            ))}
          </div>
        ) : null}

        {follow?.next ? (
          <div
            className={cn(
              "flex items-start gap-3 rounded-[20px] px-4 py-3",
              follow.next.state === "late" ? "bg-warning-bg" : "bg-surface",
            )}
          >
            <CalendarClock
              className={cn("mt-0.5 size-5 shrink-0", follow.next.state === "late" ? "text-warning" : "text-forest")}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold">{follow.next.state === "late" ? "Étape en retard" : "Prochaine étape"}</p>
              <p className="text-[13px] text-muted">
                {follow.next.title}, {dueLabel(follow.next.due, follow.next.state).toLowerCase()}
              </p>
            </div>
          </div>
        ) : null}

        {follow?.delays.length ? (
          <ul className="space-y-1.5">
            {follow.delays.map((d) => (
              <li key={d} className="flex items-center gap-2 text-[13px] font-medium text-warning">
                <TriangleAlert className="size-4 shrink-0" aria-hidden />
                {d}
              </li>
            ))}
          </ul>
        ) : null}

        {vegetation !== undefined ? (
          <div className={cn("rounded-[20px] px-4 py-3", vegetation?.state === "drop" ? "bg-danger-bg" : "bg-surface")}>
            <p className="flex items-center gap-2 text-[14px] font-semibold">
              <Layers className="size-4 text-forest" aria-hidden />
              Végétation (satellite)
            </p>
            {!vegetation ? (
              <p className="mt-1 text-[13px] text-muted">Suivie pendant un cycle de culture en cours.</p>
            ) : vegetation.ndvi === null ? (
              <p className="mt-1 text-[13px] text-muted">Pas d&apos;image fiable depuis plus de 15 jours.</p>
            ) : (
              <p className="mt-1 text-[13px] text-muted">
                NDVI <span className="tabular font-mono font-semibold text-ink">{formatIndex(vegetation.ndvi)}</span>
                {vegetation.changePct !== null ? (
                  <span className={cn("tabular font-mono font-semibold", vegetation.state === "drop" ? "text-danger" : "text-ink")}>
                    {" "}
                    ({vegetation.changePct > 0 ? "+" : ""}
                    {vegetation.changePct.toLocaleString("fr-FR")} %)
                  </span>
                ) : null}
                {vegetation.observedOn ? ` · image du ${vegDate(vegetation.observedOn)}` : ""}
                {vegetation.validPct !== null ? ` · ${Math.round(vegetation.validPct)} % de pixels valides` : ""}
              </p>
            )}
          </div>
        ) : null}

        <dl className="grid grid-cols-3 gap-2">
          {[
            ["Visites", details ? String(details.visit_count) : "…"],
            ["Diagnostics", String(follow?.openDiagnostics ?? 0)],
            ["Étapes", follow?.total ? `${follow.done}/${follow.total}` : "–"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-surface px-3 py-2.5">
              <dd className="tabular font-mono text-[16px] font-semibold">{value}</dd>
              <dt className="text-[12px] text-muted">{label}</dt>
            </div>
          ))}
        </dl>

        <div className="grid gap-2">
          <Link
            href={`/parcelles/${parcel.id}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-forest text-[14px] font-bold text-white hover:bg-brand-700"
          >
            Ouvrir la fiche AgroID
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <div className="grid grid-cols-2 gap-2">
            {parcel.agroid ? (
              <Link
                href={`/parcelles/${parcel.id}/fiche`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-line-strong text-[13px] font-semibold hover:bg-surface"
              >
                <Printer className="size-4" aria-hidden />
                Imprimer
              </Link>
            ) : null}
            {details?.operator?.id ? (
              <Link
                href={`/producteurs/${details.operator.id}`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-line-strong text-[13px] font-semibold hover:bg-surface"
              >
                <UserRound className="size-4" aria-hidden />
                Le producteur
              </Link>
            ) : null}
          </div>
        </div>

        <div className="border-t border-line pt-4">
          <p className="text-[14px] font-semibold">Derniers événements</p>
          {details === undefined ? (
            <p className="mt-2 inline-flex items-center gap-2 text-[13px] text-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Chargement…
            </p>
          ) : (
            <ul className="mt-2 space-y-3">
              {details?.last_visit_at ? (
                <li className="flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-forest">
                    <Eye className="size-4" aria-hidden />
                  </span>
                  <span className="text-[13px]">
                    Dernière visite de terrain
                    <span className="block text-[12px] text-muted">{shortDate(details.last_visit_at)}</span>
                  </span>
                </li>
              ) : null}
              {details?.diagnostics.map((d) => (
                <li key={d.id}>
                  <Link href={`/diagnostics/${d.id}`} className="flex items-start gap-3 rounded-lg hover:bg-surface">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-forest">
                      <Activity className="size-4" aria-hidden />
                    </span>
                    <span className="text-[13px]">
                      Diagnostic{d.crop ? ` ${d.crop.toLowerCase()}` : ""} : {d.status_label.toLowerCase()}
                      <span className="block text-[12px] text-muted">{shortDate(d.created_at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
              {details && !details.last_visit_at && !details.diagnostics.length ? (
                <li className="text-[13px] text-muted">Aucune visite ni diagnostic pour le moment.</li>
              ) : null}
              {details === null ? <li className="text-[13px] text-muted">Détails indisponibles pour le moment.</li> : null}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
