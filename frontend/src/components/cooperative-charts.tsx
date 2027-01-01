/**
 * Lot 46A : graphiques de l'accueil de la coopérative, tirés du bilan de la campagne choisie.
 * Cultures (anneau), production attendue (barres), étapes par village (barres empilées) et
 * activité terrain des huit dernières semaines (courbes). Lot 46B : une carte par graphique,
 * placée selon l'onglet de l'accueil.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  BarChart,
  DonutChart,
  StackedBars,
} from "@/components/charts";
import { Card } from "@/components/ui/card";
import {
  cropSlices,
  fr,
  placeRows,
  productionBars,
  weeklySeries,
} from "@/lib/dashboard-charts";
import type { components } from "@/lib/api/schema";
import { cn } from "@/lib/utils";

type Report = components["schemas"]["CampaignReport"];

function ChartCard({
  title,
  hint,
  children,
  className,
  action,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className={cn("flex flex-col gap-4 p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-bold text-ink">
            {title}
          </h2>
          {hint ? (
            <p className="mt-0.5 text-[12.5px] text-muted">{hint}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="grid flex-1 place-items-center rounded-xl bg-surface px-4 py-8 text-center text-[13px] text-muted">
      {children}
    </p>
  );
}

/** Surfaces par culture (anneau). */
export function CropsChartCard({
  report,
  className,
}: {
  report: Report;
  className?: string;
}) {
  const slices = cropSlices(report.crops);
  return (
    <ChartCard
      className={className}
      title="Cultures de la campagne"
      hint={`${fr(report.scope.area_ha)} ha sur ${report.scope.parcels} parcelle${report.scope.parcels > 1 ? "s" : ""}`}
    >
      {slices.length ? (
        <DonutChart slices={slices} unit="ha" centerLabel="hectares" />
      ) : (
        <Empty>Aucune culture déclarée pour cette campagne.</Empty>
      )}
    </ChartCard>
  );
}

/** Production attendue par culture, avec sa fourchette. */
export function ProductionChartCard({
  report,
  campaignId,
  className,
}: {
  report: Report;
  campaignId: string;
  className?: string;
}) {
  const production = productionBars(report.crops);
  const totalT = production.reduce((s, b) => s + b.expectedT, 0);
  return (
    <ChartCard
      className={className}
      title="Production attendue par culture"
      hint={
        production.length
          ? `${fr(totalT, 0)} t attendues ; le trait fin montre la fourchette basse et haute`
          : undefined
      }
      action={
        <Link
          href={`/campagnes/${campaignId}/bilan`}
          className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline"
        >
          Bilan
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      }
    >
      {production.length ? (
        <BarChart
          unit="t"
          bars={production.map((b) => ({
            label: b.label,
            value: b.expectedT,
            color: b.color,
            range: [b.lowT, b.highT],
            title: `${b.label} : ${fr(b.expectedT)} t attendues (de ${fr(b.lowT)} à ${fr(b.highT)} t)${b.harvestedT ? `, ${fr(b.harvestedT)} t déjà récoltées` : ""}`,
          }))}
        />
      ) : (
        <Empty>
          Production attendue inconnue : il manque un rendement de référence
          validé pour ces cultures.
        </Empty>
      )}
    </ChartCard>
  );
}

/** Étapes d'itinéraire faites à temps, par village. */
export function PlacesChartCard({
  report,
  className,
}: {
  report: Report;
  className?: string;
}) {
  const places = placeRows(report.itinerary.by_place);
  return (
    <ChartCard
      className={className}
      title="Étapes faites à temps, par village"
      hint={
        report.itinerary.on_time_pct !== null &&
        report.itinerary.on_time_pct !== undefined
          ? `${fr(report.itinerary.on_time_pct, 0)} % des étapes faites à temps`
          : "Étapes des itinéraires techniques"
      }
    >
      {places.length ? (
        <StackedBars
          parts={[
            { key: "onTime", label: "À temps", color: "#3a9442" },
            { key: "late", label: "En retard", color: "#e8aa17" },
            { key: "remaining", label: "À venir", color: "#c5d2c6" },
          ]}
          rows={places.map((p) => ({
            label: p.place,
            values: { onTime: p.onTime, late: p.late, remaining: p.remaining },
            note: `${p.onTimePct} %`,
          }))}
        />
      ) : (
        <Empty>
          Aucun itinéraire technique validé sur les cultures de cette campagne.
        </Empty>
      )}
    </ChartCard>
  );
}

/** Visites et diagnostics des huit dernières semaines. */
export function ActivityChartCard({
  report,
  className,
}: {
  report: Report;
  className?: string;
}) {
  const weekly = weeklySeries(report.field.weekly);
  return (
    <ChartCard
      className={className}
      title="Activité terrain, 8 semaines"
      hint={`${fr(report.field.visits, 0)} visite${report.field.visits > 1 ? "s" : ""} et ${fr(report.health.diagnostics, 0)} diagnostic${report.health.diagnostics > 1 ? "s" : ""} depuis le début de la campagne`}
    >
      {weekly.total ? (
          <WeeklyBars labels={weekly.labels} series={weekly.series} />      ) : (
        <Empty>Aucune visite ni diagnostic ces huit dernières semaines.</Empty>
      )}
    </ChartCard>
  );
}

const BAR_COLORS = ["bg-leaf", "bg-gold"]; 

function WeeklyBars({
  labels,
  series,
}: {
  labels: string[];
  series: { name: string; values: number[] }[];
}) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));

  return (
    <div>
      <ul className="flex gap-4 text-[12px] text-muted">
        {series.map((s, i) => (
          <li key={s.name} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-sm ${BAR_COLORS[i]}`} aria-hidden />
            {s.name}
          </li>
        ))}
      </ul>

      <ol className="mt-3 flex gap-2">
        {labels.map((label, w) => (
          <li key={label} className="min-w-0 flex-1">
            <div className="flex h-36 items-end justify-center gap-1 border-b border-line">
              {series.map((s, i) => {
                const value = s.values[w] ?? 0;

                return (
                  <div
                    key={s.name}
                    className="flex h-full w-full max-w-4 flex-col items-center justify-end"
                    title={`${label} · ${s.name} : ${value}`}
                  >
                    {value ? (
                      <span className="text-[11px] font-semibold text-ink">{value}</span>
                    ) : null}
                    <span
                      className={`block w-full rounded-t ${BAR_COLORS[i]}`}
                      style={{ height: `${(value / max) * 85}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <span className="mt-1.5 block truncate text-center text-[10.5px] text-muted">
              {label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}