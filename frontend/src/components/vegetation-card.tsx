"use client";

import { CloudOff, Info, Layers } from "lucide-react";
import { useState } from "react";

import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { cn } from "@/lib/utils";
import {
  INDEX_LABELS,
  type VegetationIndex,
  formatIndex,
  indexValue,
  shortDate,
} from "@/lib/vegetation";

type ParcelVegetation = components["schemas"]["ParcelVegetation"];
type Point = ParcelVegetation["observations"][number];

const W = 640;
const H = 220;
const PAD = { left: 36, right: 12, top: 12, bottom: 28 };
const PARCEL = "#b42318";
const NEIGHBORS = "#3a9442";
const BAND = "#d6ecd8";
const CLOUD = "#9aa89f";
/** Échelle fixe de chaque indice : la courbe se lit sans ré-étalonnage d'une parcelle à l'autre. */
const RANGE: Record<VegetationIndex, [number, number]> = {
  ndvi: [0, 1],
  ndmi: [-0.6, 0.6],
  ndwi: [-0.8, 0.6],
};

function reliable(p: Point) {
  return p.status === "usable" || p.status === "unconfirmed_outline";
}

function Chart({
  data,
  index,
}: {
  data: ParcelVegetation;
  index: VegetationIndex;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const points = data.observations;
  const days: number[] = points.map((p) => new Date(p.observed_on).getTime());
  const sowing = data.cycle?.sowing_date
    ? new Date(data.cycle.sowing_date).getTime()
    : null;
  // « Aujourd'hui » du serveur (semis + jours écoulés) : rendu stable, sans horloge du navigateur.
  const today =
    sowing !== null && data.cycle?.days_since_sowing != null
      ? sowing + data.cycle.days_since_sowing * 86400000
      : Math.max(0, ...days);
  const start = Math.min(sowing ?? days[0] ?? today, ...days);
  const end = Math.max(today, ...days, start + 86400000 * 7);
  const [lo, hi] = RANGE[index];
  const x = (t: number) =>
    PAD.left + ((t - start) / (end - start)) * (W - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top +
    (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) *
      (H - PAD.top - PAD.bottom);
  const good = points
    .map((p, i) => ({ p, t: days[i], v: indexValue(p, index) }))
    .filter((d) => reliable(d.p) && d.v !== null) as {
    p: Point;
    t: number;
    v: number;
  }[];
  const line = good.map((d) => `${x(d.t)},${y(d.v)}`).join(" ");
  const near =
    index === "ndvi"
      ? data.neighbors
          .map(
            (n) =>
              `${x(new Date(n.observed_on).getTime())},${y(n.ndvi_median)}`,
          )
          .join(" ")
      : "";
  const ticks = [lo, (lo + hi) / 2, hi];
  // Fourchette normale (courbe validée) : jours depuis le semis → dates.
  const band =
    index === "ndvi" && sowing !== null && data.reference.length > 1
      ? [
          ...data.reference.map(
            (r) => `${x(sowing + r.day * 86400000)},${y(r.high)}`,
          ),
          ...[...data.reference]
            .reverse()
            .map((r) => `${x(sowing + r.day * 86400000)},${y(r.low)}`),
        ].join(" ")
      : "";
  const shown = hover !== null ? good[hover] : null;

  return (
    <div className="relative mt-4">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${INDEX_LABELS[index].name} de la parcelle par passage du satellite`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke="#e8efe8"
            />
            <text
              x={PAD.left - 6}
              y={y(t) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#5b6b62"
            >
              {t.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}
            </text>
          </g>
        ))}
        {sowing ? (
          <text x={x(sowing)} y={H - 8} fontSize="11" fill="#5b6b62">
            Semis
          </text>
        ) : null}
        <line
          x1={x(today)}
          x2={x(today)}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke="#10231a"
          strokeDasharray="3 3"
        />
        <text
          x={x(today)}
          y={H - 8}
          textAnchor="end"
          fontSize="11"
          fill="#10231a"
        >
          Aujourd&apos;hui
        </text>
        {band ? <polygon points={band} fill={BAND} opacity="0.8" /> : null}
        {near ? (
          <polyline
            points={near}
            fill="none"
            stroke={NEIGHBORS}
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        ) : null}
        {good.length > 1 ? (
          <polyline
            points={line}
            fill="none"
            stroke={PARCEL}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : null}
        {/* Passages nuageux : repère creux sur l'axe, aucune valeur inventée. */}
        {points.map((p, i) =>
          reliable(p) ? null : (
            <circle
              key={p.observed_on}
              cx={x(days[i] ?? start)}
              cy={H - PAD.bottom}
              r="4"
              fill="white"
              stroke={CLOUD}
              strokeWidth="1.5"
              strokeDasharray="2 2"
            >
              <title>{`${shortDate(p.observed_on)} : image ${p.status === "too_small" ? "peu fiable (parcelle trop petite)" : "trop nuageuse"}`}</title>
            </circle>
          ),
        )}
        {good.map((d, i) => (
          <g key={d.p.observed_on} onMouseEnter={() => setHover(i)}>
            <circle cx={x(d.t)} cy={y(d.v)} r="12" fill="transparent" />
            <circle
              cx={x(d.t)}
              cy={y(d.v)}
              r={i === good.length - 1 ? 5.5 : 4}
              fill={PARCEL}
              stroke="white"
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>
      {shown ? (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md bg-ink px-2.5 py-1.5 text-[12px] whitespace-nowrap text-white"
          style={{
            left: `${(x(shown.t) / W) * 100}%`,
            top: `${(y(shown.v) / H) * 100}%`,
          }}
        >
          {shortDate(shown.p.observed_on)}
          {shown.p.days_since_sowing !== null
            ? ` · jour ${shown.p.days_since_sowing}`
            : ""}{" "}
          · {INDEX_LABELS[index].short} {formatIndex(shown.v)} ·{" "}
          {Math.round(shown.p.valid_pixel_pct)} % de pixels valides
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-5 rounded"
            style={{ backgroundColor: PARCEL }}
            aria-hidden
          />
          Cette parcelle
        </span>
        {index === "ndvi" ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-0 w-5 border-t-2 border-dashed"
              style={{ borderColor: NEIGHBORS }}
              aria-hidden
            />
            {data.neighbors.length
              ? "Voisines : même culture, semis à 10 jours près, moins de 5 km"
              : "Voisines : pas encore 3 parcelles comparables"}
          </span>
        ) : null}
        {band ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-5 rounded-sm"
              style={{ backgroundColor: BAND }}
              aria-hidden
            />
            Fourchette normale (référentiel validé)
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full border-[1.5px] border-dashed"
            style={{ borderColor: CLOUD }}
            aria-hidden
          />
          Image trop nuageuse
        </span>
      </div>
    </div>
  );
}

/** Lot 44B : végétation de la parcelle sur la campagne en cours (Sentinel-2). */
export function VegetationCard({ data }: { data: ParcelVegetation }) {
  const [index, setIndex] = useState<VegetationIndex>("ndvi");
  const latest = data.latest;
  const cycle = data.cycle;

  if (!data.tracked) {
    return (
      <Card className="rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Layers className="size-4 text-leaf" aria-hidden />
          Végétation
        </h2>
        <p className="mt-2 text-[13px] text-muted">
          Le satellite suit la parcelle pendant un cycle de culture en cours.
          Démarrez le cycle pour voir la vigueur de la culture à chaque passage.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-5">
      <Card className="rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">
              Végétation de la culture sur la campagne
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {cycle?.crop}
              {cycle?.sowing_date
                ? ` · semé le ${shortDate(cycle.sowing_date, true)}`
                : ""}
              {cycle?.days_since_sowing !== null &&
              cycle?.days_since_sowing !== undefined
                ? ` · jour ${cycle.days_since_sowing}`
                : ""}
            </p>
          </div>
          <span
            className="inline-flex rounded-lg bg-surface p-0.5"
            role="group"
            aria-label="Indice affiché"
          >
            {(Object.keys(INDEX_LABELS) as VegetationIndex[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIndex(key)}
                aria-pressed={index === key}
                title={INDEX_LABELS[key].name}
                className={cn(
                  "h-8 rounded-md px-3 text-[12.5px] font-semibold transition-colors",
                  index === key
                    ? "bg-forest text-white"
                    : "text-muted hover:text-ink",
                )}
              >
                {INDEX_LABELS[key].short}
              </button>
            ))}
          </span>
        </div>
        {data.observations.length ? (
          <Chart data={data} index={index} />
        ) : (
          <div className="mt-4 grid h-[180px] place-items-center rounded-xl bg-surface text-center">
            <p className="max-w-sm px-6 text-[13px] text-muted">
              {data.enabled
                ? "Aucun passage du satellite enregistré depuis le semis. La recherche se refait chaque matin."
                : "Le service satellite n'est pas encore activé sur la plateforme."}
            </p>
          </div>
        )}
        <p className="mt-3 text-[12px] text-muted">
          {INDEX_LABELS[index].help}
        </p>
      </Card>

      <Card className="rounded-2xl p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold">Dernière image fiable</h2>
          <span className="tabular font-mono text-[12px] text-muted">
            {latest ? shortDate(latest.observed_on) : "—"}
          </span>
        </div>
        {latest ? (
          <dl className="mt-3 space-y-2 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Vigueur (NDVI)</dt>
              <dd className="tabular font-mono font-semibold">
                {formatIndex(latest.ndvi_mean)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Depuis le passage précédent</dt>
              <dd
                className={cn(
                  "tabular font-mono font-semibold",
                  data.state === "drop" ? "text-danger" : "",
                )}
              >
                {data.change_pct === null
                  ? "—"
                  : `${data.change_pct > 0 ? "+" : ""}${data.change_pct.toLocaleString("fr-FR")} %`}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Humidité (NDMI)</dt>
              <dd className="tabular font-mono font-semibold">
                {formatIndex(latest.ndmi_mean)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Pixels valides</dt>
              <dd className="tabular font-mono font-semibold">
                {Math.round(latest.valid_pixel_pct)} %
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Passages fiables</dt>
              <dd className="tabular font-mono font-semibold">
                {data.reliable_passes} sur {data.passes}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
            <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            Pas encore d&apos;image fiable sur cette campagne.
          </p>
        )}
        {latest?.status === "unconfirmed_outline" ? (
          <p className="mt-3 rounded-lg bg-warning-bg px-3 py-2 text-[12.5px] text-warning">
            Contour tracé ou importé : à confirmer par un relevé GPS pour que
            les indices fassent foi.
          </p>
        ) : null}
        {data.state === "drop" ? (
          <p className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-[12.5px] text-danger">
            Vigueur en baisse d&apos;au moins 15 % depuis le passage précédent :
            à vérifier sur le terrain.
          </p>
        ) : null}
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface px-3 py-2.5 text-[12px] text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {data.source}. De juillet à septembre, les nuages rendent les images
          rares : la fiche garde alors la dernière image fiable.
          {data.reference_available
            ? " La fourchette normale vient du référentiel validé par les agronomes."
            : " La fourchette normale de la culture s'affichera quand les agronomes auront validé sa courbe."}
        </p>
      </Card>

      {data.signals.length ? <Signals signals={data.signals} /> : null}
    </div>
  );
}

function signalStatus(s: ParcelVegetation["signals"][number]) {
  if (s.outcome === "confirmed") return "Confirmé sur le terrain";
  if (s.outcome === "false_alarm") return "Fausse alerte";
  const parts = [];
  if (s.sent_at) parts.push(`Conseil envoyé le ${shortDate(s.sent_at)}`);
  if (s.visit_on) parts.push(`Visite prévue le ${shortDate(s.visit_on)}`);
  if (parts.length) return parts.join(" · ");
  return s.review_status === "validated"
    ? "Validé par l'agronome"
    : "À valider par l'agronome";
}

const SIGNAL_TONE: Record<string, string> = {
  urgent: "border-danger/40 bg-danger-bg",
  important: "border-gold bg-gold-soft/50",
  watch: "border-line bg-surface",
};

/** Lot 44C : constats du moteur sur la campagne (les alertes rejetées n'y sont pas). */
function Signals({ signals }: { signals: ParcelVegetation["signals"] }) {
  return (
    <Card className="rounded-2xl p-5 lg:col-span-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[16px] font-semibold">Constats de la campagne</h2>
        <p className="text-[12px] text-muted">
          Gardés dans la mémoire de l&apos;AgroID · relus par l&apos;agronome
          référent
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {signals.map((s) => (
          <li
            key={s.id}
            className={cn(
              "flex flex-wrap items-start justify-between gap-2 rounded-xl border px-4 py-3",
              SIGNAL_TONE[s.severity] ?? SIGNAL_TONE.watch,
            )}
          >
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold">
                {shortDate(s.observed_on)} · {s.rule_name}
              </span>
              <span className="block text-[12.5px] text-muted">
                {s.finding}
              </span>
            </span>
            <span className="shrink-0 text-right text-[12.5px] font-semibold">
              {signalStatus(s)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
