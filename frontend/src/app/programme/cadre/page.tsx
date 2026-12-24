import { Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  type CarrierFramework,
  type CarrierIndicator,
  FREQUENCY_LABELS,
  LEVELS,
  showValue,
  STATUS_TONES,
} from "@/lib/monitoring";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { ProgramPicker } from "../program-picker";

export const metadata: Metadata = { title: "Cadre de résultats" };

const WATCH = [
  "late",
  "to_enter",
  "to_validate",
  "entry_overdue",
  "value_pending",
];
const FILTERS = [
  { key: "tous", label: "Tous" },
  { key: "calcules", label: "Calculés par PEST AI" },
  { key: "declares", label: "Déclarés" },
  { key: "a-regarder", label: "À regarder" },
] as const;

function keep(filter: string, r: CarrierIndicator) {
  if (filter === "calcules") return r.indicator.kind === "computed";
  if (filter === "declares") return r.indicator.kind === "declared";
  if (filter === "a-regarder") return WATCH.includes(r.status);
  return true;
}

function Progress({ r }: { r: CarrierIndicator }) {
  if (r.progress === null || r.progress === undefined)
    return <span className="text-[13px] text-muted">—</span>;
  return (
    <span className="flex items-center gap-2">
      <span
        className="h-1.5 w-20 overflow-hidden rounded-full bg-subtle"
        role="img"
        aria-label={`${r.progress} % du chemin vers la cible`}
      >
        <span
          className={cn(
            "block h-full rounded-full",
            r.status === "late"
              ? "bg-gold"
              : r.status === "reached"
                ? "bg-brand-500"
                : "bg-brand-800",
          )}
          style={{ width: `${r.progress}%` }}
        />
      </span>
      <span className="text-[12px] text-muted tabular-nums">
        {r.progress} %
      </span>
    </span>
  );
}

/**
 * Lot 43B2 : cadre de résultats du programme (organisation porteuse). Valeur de départ, cible,
 * dernière valeur, progression et état calculé à partir des jalons.
 */
export default async function ProgramFrameworkPage({
  searchParams,
}: {
  searchParams: Promise<{ programme?: string; filtre?: string }>;
}) {
  const { programme, filtre } = await searchParams;
  const filter = FILTERS.some((f) => f.key === filtre)
    ? (filtre as string)
    : "tous";
  const ctx = await loadProgramContext(programme);
  const { program, programs } = ctx;
  let data: CarrierFramework | null = null;
  if (program) {
    const res = await ctx.api.GET("/api/v1/programs/{id}/indicators/", {
      params: { header: ctx.header, path: { id: program.id } },
    });
    data = res.data ?? null;
  }
  const all = data?.indicators ?? [];
  const shown = all.filter((r) => keep(filter, r));
  const count = (key: string) => all.filter((r) => keep(key, r)).length;
  const query = (extra: Record<string, string>) => {
    const q = new URLSearchParams({
      ...(programme ? { programme } : {}),
      ...extra,
    });
    return `?${q.toString()}`;
  };
  const end = data?.end_date ? `fin ${data.end_date.slice(0, 4)}` : "finale";

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme/cadre"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Cadre de résultats"]}
    >
      <PageHeader
        context={program ? `${program.name} · ${ctx.org.name}` : ctx.org.name}
        title="Cadre de résultats"
        description={
          all.length
            ? `${all.length} indicateur${all.length > 1 ? "s" : ""} : la valeur de départ, la cible ${end} et où vous en êtes.`
            : "Les indicateurs du programme, installés par PEST AI."
        }
        actions={
          programs.length > 1 && program ? (
            <ProgramPicker
              programs={programs}
              current={program.id}
              base="/programme/cadre"
            />
          ) : undefined
        }
      />

      {!program || !data ? (
        <Card className="p-6 text-[14px] text-muted">
          Votre organisation ne porte encore aucun programme.
        </Card>
      ) : !all.length ? (
        <Card className="p-6 text-[14px] text-muted">
          PEST AI n&apos;a pas encore installé le cadre de résultats de ce
          programme.
        </Card>
      ) : (
        <>
          {!data.monitoring_started_at ? (
            <p className="mb-4 rounded-2xl bg-warning-bg px-5 py-3 text-[14px]">
              Le suivi n&apos;a pas encore démarré : PEST AI fixe les valeurs de
              départ et les cibles, puis les valeurs sont calculées.
            </p>
          ) : null}

          <Card className="mb-4 flex flex-wrap items-center gap-2 p-2">
            <nav
              aria-label="Filtrer les indicateurs"
              className="flex flex-wrap gap-1"
            >
              {FILTERS.map((f) => (
                <Link
                  key={f.key}
                  href={query(f.key === "tous" ? {} : { filtre: f.key })}
                  aria-current={filter === f.key ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold",
                    filter === f.key
                      ? "bg-canvas shadow-card"
                      : "text-muted hover:bg-surface",
                  )}
                >
                  {f.key === "a-regarder" ? (
                    <span
                      className="size-1.5 rounded-full bg-gold"
                      aria-hidden
                    />
                  ) : null}
                  {f.label} · {count(f.key)}
                </Link>
              ))}
            </nav>
          </Card>

          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[960px] text-left text-[14px]">
              <thead className="bg-surface text-[13px] text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-3 py-3 font-semibold">Indicateur</th>
                  <th className="px-3 py-3 font-semibold">Source</th>
                  <th className="px-3 py-3 text-right font-semibold">Départ</th>
                  <th className="px-3 py-3 text-right font-semibold">Cible</th>
                  <th className="px-3 py-3 text-right font-semibold">Actuel</th>
                  <th className="px-3 py-3 font-semibold">Vers la cible</th>
                  <th className="px-3 py-3 font-semibold">Fréquence</th>
                  <th className="px-5 py-3 text-right font-semibold">État</th>
                </tr>
              </thead>
              {LEVELS.map((level) => {
                const rows = shown.filter(
                  (r) => r.indicator.level === level.key,
                );
                if (!rows.length) return null;
                return (
                  <tbody key={level.key} className="border-t border-line">
                    <tr>
                      <th
                        colSpan={9}
                        scope="colgroup"
                        className="px-5 pt-4 pb-1 text-[12.5px] font-bold text-forest"
                      >
                        {level.label}
                      </th>
                    </tr>
                    {rows.map((r) => {
                      const unit = r.indicator.unit;
                      return (
                        <tr
                          key={r.id}
                          className={cn(
                            "border-t border-line first:border-t-0",
                            r.status === "late" && "bg-warning-bg",
                          )}
                        >
                          <td className="px-5 py-3 font-bold">{r.code}</td>
                          <td className="px-3 py-3">
                            <Link
                              href={`/programme/cadre/${r.id}${query({})}`}
                              className="font-semibold hover:text-forest hover:underline"
                            >
                              {r.title}{" "}
                              <span className="font-normal text-muted">
                                ({unit})
                              </span>
                            </Link>
                          </td>
                          <td className="px-3 py-3">
                            <Badge
                              tone={
                                r.indicator.kind === "declared"
                                  ? "warning"
                                  : "success"
                              }
                            >
                              {r.indicator.kind === "declared"
                                ? "Déclaré"
                                : "Calculé"}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 text-right text-muted tabular-nums">
                            {showValue({
                              value: r.baseline_value,
                              masked: false,
                            })}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {showValue({
                              value: r.target_value,
                              masked: false,
                            })}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-3 text-right font-bold tabular-nums",
                              r.status === "late" && "text-[#9a6b00]",
                            )}
                          >
                            {showValue(r.current)}
                          </td>
                          <td className="px-3 py-3">
                            <Progress r={r} />
                          </td>
                          <td className="px-3 py-3 text-[13px] text-muted">
                            {FREQUENCY_LABELS[r.frequency] ?? r.frequency}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Badge tone={STATUS_TONES[r.status] ?? "neutral"}>
                              {r.status_label}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
            {!shown.length ? (
              <p className="px-5 py-8 text-center text-[14px] text-muted">
                Aucun indicateur dans ce filtre.
              </p>
            ) : null}
          </Card>

          <p className="mt-4 flex items-start gap-3 rounded-2xl bg-brand-50 px-5 py-4 text-[13px] text-forest">
            <Info className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            <span>
              Calculé : PEST AI le tire des visites, cycles et récoltes saisis
              sur le terrain ; personne ne le modifie à la main. Déclaré : saisi
              par votre équipe avec une pièce justificative (bientôt).
              L&apos;état se calcule à partir des jalons ; un chiffre qui porte
              sur moins de 5 personnes est masqué.
              {data.indicators_computed_at
                ? ` Dernier calcul le ${formatDate(data.indicators_computed_at)}.`
                : ""}
            </span>
          </p>
        </>
      )}
    </AppShell>
  );
}
