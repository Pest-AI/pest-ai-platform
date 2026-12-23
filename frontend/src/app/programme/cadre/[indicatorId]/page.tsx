import { Flag, Lock, Milestone, Target, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  FREQUENCY_LABELS,
  LEVELS,
  periodLabel,
  showValue,
  STATUS_TONES,
} from "@/lib/monitoring";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import { formatDate } from "@/lib/spaces";

import { DeclaredPeriods } from "./declared-periods";
import { TargetsForm } from "./targets-form";
import { ValueChart } from "./value-chart";

export const metadata: Metadata = { title: "Fiche indicateur" };

const UUID = /^[0-9a-f-]{36}$/;
const METHODS: Record<string, string> = {
  weighed: "pesées",
  estimated: "estimées",
  declared: "déclarées",
};

type Shown = { value?: number | string | null; masked: boolean };

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[14px]">
      <span>{label}</span>
      <span className="font-bold tabular-nums">{value}</span>
    </div>
  );
}

function shownCount(c: Shown | undefined, unit = "") {
  if (!c) return "—";
  if (c.masked) return "Masqué";
  if (c.value === null || c.value === undefined) return "—";
  return `${Number(c.value).toLocaleString("fr-FR")}${unit}`;
}

/** Lot 43B2 : fiche d'un indicateur (organisation porteuse). */
export default async function IndicatorPage({
  params,
  searchParams,
}: {
  params: Promise<{ indicatorId: string }>;
  searchParams: Promise<{ programme?: string }>;
}) {
  const { indicatorId } = await params;
  const { programme } = await searchParams;
  if (!UUID.test(indicatorId)) notFound();
  const ctx = await loadProgramContext(programme);
  if (!ctx.program) notFound();
  const { data } = await ctx.api.GET(
    "/api/v1/programs/{id}/indicators/{indicator_pk}/",
    {
      params: {
        header: ctx.header,
        path: { id: ctx.program.id, indicator_pk: indicatorId },
      },
    },
  );
  if (!data) notFound();

  const unit = data.indicator.unit;
  const level = LEVELS.find((l) => l.key === data.indicator.level)?.label ?? "";
  const source =
    data.indicator.kind === "declared"
      ? "déclaré par l'ONG"
      : "calculé par PEST AI";
  const last = data.values[data.values.length - 1];
  const breakdowns = (last && !last.masked ? last.breakdowns : {}) as {
    women?: Shown;
    women_share?: Shown;
    sex_known_share?: number | null;
    cooperatives?: { name: string; value: string | null; masked: boolean }[];
    methods?: Record<string, number>;
  };
  const late = data.status === "late";
  const gap =
    late && data.expected && data.judged?.value
      ? Number(data.expected) - Number(data.judged.value)
      : null;
  const back = `/programme/cadre${programme ? `?programme=${programme}` : ""}`;
  const endLabel = data.program_end_date
    ? `fin ${data.program_end_date.slice(0, 4)}`
    : "finale";
  const methods = Object.entries(breakdowns.methods ?? {});
  const declared = data.indicator.kind === "declared";
  // Lot 43C : seules les valeurs validées comptent ; cible sur le total → courbe du cumul.
  const counted = data.values.filter(
    (v) => !declared || v.status === "validated",
  );
  let running = 0;
  const series = data.indicator.cumulative
    ? counted.map((v) => {
        if (!v.masked && v.value != null) running += Number(v.value);
        return { ...v, value: v.masked ? null : String(running) };
      })
    : counted;
  const methodTotal = methods.reduce((s, [, n]) => s + n, 0);

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme/cadre"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Cadre de résultats", data.code]}
    >
      <PageHeader
        back={{ href: back, label: "Cadre de résultats" }}
        overline={`${data.code} · ${level} · ${source}`}
        title={data.title}
        description={data.indicator.method}
        actions={
          <Badge tone={STATUS_TONES[data.status] ?? "neutral"}>
            {data.status_label}
          </Badge>
        }
      />

      <StatRow>
        <Stat
          label="Départ"
          value={showValue({ value: data.baseline_value, masked: false })}
          unit={data.baseline_value ? unit : undefined}
          hint={
            data.baseline_value === null || data.baseline_value === undefined
              ? "à fixer par PEST AI"
              : data.baseline_date
                ? `au ${formatDate(data.baseline_date)}`
                : undefined
          }
          icon={Flag}
          iconTone="night"
        />
        <Stat
          label="Actuel"
          value={showValue(data.current)}
          unit={
            data.current && !data.current.masked && data.current.value
              ? unit
              : undefined
          }
          hint={
            data.current?.masked
              ? "moins de 5 personnes"
              : gap !== null
                ? `${gap.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${unit} sous le jalon`
                : data.current
                  ? periodLabel(data.current.period_start, data.frequency)
                  : "pas encore de valeur"
          }
          hintTone={late ? "warning" : "muted"}
          valueTone={late ? "warning" : "ink"}
          icon={TrendingUp}
          iconTone={late ? "gold" : "night"}
          highlighted={late}
        />
        <Stat
          label={`Cible ${endLabel}`}
          value={showValue({ value: data.target_value, masked: false })}
          unit={data.target_value ? unit : undefined}
          hint={
            data.progress !== null && data.progress !== undefined
              ? `${data.progress} % du chemin`
              : undefined
          }
          icon={Target}
          iconTone="brand"
        />
        <Stat
          label="Prochain jalon"
          value={
            data.next_milestone
              ? showValue({ value: data.next_milestone.value, masked: false })
              : "—"
          }
          unit={data.next_milestone ? unit : undefined}
          hint={
            data.next_milestone
              ? `au ${formatDate(data.next_milestone.due_date)}`
              : "aucun jalon à venir"
          }
          icon={Milestone}
          iconTone="night"
        />
      </StatRow>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[17px]">
                {data.indicator.cumulative
                  ? "Cumul depuis le début"
                  : "Évolution"}{" "}
                · {(FREQUENCY_LABELS[data.frequency] ?? "").toLowerCase()}
              </h2>
              {data.target_value ? (
                <span className="flex items-center gap-2 text-[12.5px] text-muted">
                  <span
                    className="inline-block h-0 w-5 border-t-2 border-dashed border-gold-deep"
                    aria-hidden
                  />
                  Cible{" "}
                  {showValue({ value: data.target_value, masked: false }, unit)}
                </span>
              ) : null}
            </div>
            <div className="mt-4">
              <ValueChart
                values={series}
                frequency={data.frequency}
                baseline={data.baseline_value ?? null}
                target={data.target_value ?? null}
                unit={unit}
              />
            </div>
          </Card>

          {declared ? (
            <Card className="p-0">
              <div className="px-5 pt-4 pb-2">
                <h2 className="text-[15px]">Valeurs à déclarer</h2>
                <p className="mt-0.5 text-[13px] text-muted">
                  Une valeur par période, avec sa pièce justificative, à saisir
                  au plus tard 15 jours après la fin de la période. Une autre
                  personne de votre organisation la valide.
                </p>
              </div>
              {data.periods.length ? (
                <DeclaredPeriods
                  programId={data.program_id}
                  indicatorId={data.id}
                  frequency={data.frequency}
                  unit={unit}
                  people={data.counts_people}
                  periods={data.periods}
                />
              ) : (
                <p className="px-5 pb-5 text-[14px] text-muted">
                  La saisie s&apos;ouvre quand PEST AI démarre le suivi du
                  programme.
                </p>
              )}
            </Card>
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full min-w-[520px] text-left text-[14px]">
                <caption className="px-5 pt-4 pb-2 text-left text-[15px] font-bold">
                  Valeurs par période
                </caption>
                <thead className="bg-surface text-[13px] text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Période</th>
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Valeur
                    </th>
                    <th className="px-5 py-2.5 font-semibold">Calculée le</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.values].reverse().map((v) => (
                    <tr key={v.period_start} className="border-t border-line">
                      <td className="px-5 py-2.5">
                        {periodLabel(v.period_start, data.frequency)}{" "}
                        <span className="text-[12.5px] text-muted">
                          ({formatDate(v.period_start)} au{" "}
                          {formatDate(v.period_end)})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                        {showValue(v, unit)}
                      </td>
                      <td className="px-5 py-2.5 text-[13px] text-muted">
                        {v.computed_at ? formatDate(v.computed_at) : "—"}
                        {v.locked ? " · figée" : ""}
                      </td>
                    </tr>
                  ))}
                  {!data.values.length ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-5 py-6 text-center text-[14px] text-muted"
                      >
                        {data.status === "to_validate"
                          ? "La méthode doit encore être validée par les agronomes de PEST AI."
                          : data.indicator.kind === "declared"
                            ? "La saisie des valeurs déclarées arrive bientôt."
                            : "Pas encore de valeur calculée."}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <Card className="p-5">
            <h2 className="text-[16px]">Comment c&apos;est calculé</h2>
            <dl className="mt-3 divide-y divide-line text-[14px]">
              <div className="pb-3">
                <dt className="text-[13px] font-bold text-muted">Méthode</dt>
                <dd className="mt-0.5">{data.indicator.method}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[13px] font-bold text-muted">Source</dt>
                <dd className="mt-0.5">{data.indicator.source}</dd>
              </div>
              {data.baseline_source ? (
                <div className="py-3">
                  <dt className="text-[13px] font-bold text-muted">
                    Valeur de départ
                  </dt>
                  <dd className="mt-0.5">{data.baseline_source}</dd>
                </div>
              ) : null}
              <div className="pt-3">
                <dt className="text-[13px] font-bold text-muted">État</dt>
                <dd className="mt-0.5">
                  Comparé à la trajectoire : départ, jalons, puis cible à la fin
                  du programme.
                  {data.expected
                    ? ` Valeur attendue à la dernière période finie : ${showValue({ value: data.expected, masked: false }, unit)}.`
                    : ""}
                </dd>
              </div>
            </dl>
            {data.indicator.kind === "computed" ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface px-3 py-2 text-[12.5px] text-muted">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Calculé : ni l&apos;ONG ni PEST AI ne peut le modifier à la
                main.
              </p>
            ) : null}
          </Card>

          {breakdowns.women ||
          breakdowns.cooperatives?.length ||
          methods.length ? (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px]">Ventilations</h2>
                <Badge tone="neutral">Moins de 5 personnes : masqué</Badge>
              </div>
              {breakdowns.women ? (
                <div className="mt-3">
                  <p className="text-[13px] font-bold text-forest">Par sexe</p>
                  <Line label="Femmes" value={shownCount(breakdowns.women)} />
                  <Line
                    label="Part des femmes"
                    value={shownCount(breakdowns.women_share, " %")}
                  />
                  {breakdowns.sex_known_share !== null &&
                  breakdowns.sex_known_share !== undefined ? (
                    <p className="text-[12.5px] text-muted">
                      Sexe renseigné pour {breakdowns.sex_known_share} % des
                      producteurs.
                    </p>
                  ) : null}
                </div>
              ) : null}
              {breakdowns.cooperatives?.length ? (
                <div className="mt-4">
                  <p className="text-[13px] font-bold text-forest">
                    Par coopérative
                  </p>
                  {breakdowns.cooperatives.map((c) => (
                    <Line
                      key={c.name}
                      label={c.name}
                      value={showValue(c, unit)}
                    />
                  ))}
                </div>
              ) : null}
              {methods.length ? (
                <div className="mt-4">
                  <p className="text-[13px] font-bold text-forest">
                    Récoltes comptées
                  </p>
                  {methods.map(([k, n]) => (
                    <Line
                      key={k}
                      label={METHODS[k] ?? k}
                      value={`${Math.round((100 * n) / methodTotal)} %`}
                    />
                  ))}
                </div>
              ) : null}
            </Card>
          ) : null}

          {data.can_manage && data.status !== "to_validate" ? (
            <Card className="p-5">
              <h2 className="text-[16px]">Ajuster la cible et les jalons</h2>
              <div className="mt-3">
                <TargetsForm
                  programId={data.program_id}
                  indicatorId={data.id}
                  unit={unit}
                  target={data.target_value ?? null}
                  milestones={data.milestones.map((m) => ({
                    due_date: m.due_date,
                    value: m.value,
                  }))}
                />
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </AppShell>
  );
}
