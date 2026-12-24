import {
  AlertTriangle,
  ArrowRight,
  EyeOff,
  Footprints,
  Map as MapIcon,
  UsersRound,
  Venus,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ONG_NAV } from "@/lib/navigation";
import { loadProgramContext } from "@/lib/program-context";
import {
  FRESHNESS,
  SHARING_LABELS,
  type ProgramOverview,
  showCount,
  showHectares,
} from "@/lib/programs";
import { formatDate } from "@/lib/spaces";

import { ProgramPicker } from "./program-picker";

export const metadata: Metadata = { title: "Accueil du programme" };

function period(p: { start_date: string; end_date?: string | null }) {
  return p.end_date
    ? `${formatDate(p.start_date)} – ${formatDate(p.end_date)}`
    : `depuis le ${formatDate(p.start_date)}`;
}

/** Lot 43A : accueil de l'espace programme, chiffres agrégés et masqués sous 5 personnes. */
export default async function ProgramHomePage({
  searchParams,
}: {
  searchParams: Promise<{ programme?: string }>;
}) {
  const { programme } = await searchParams;
  const ctx = await loadProgramContext(programme);
  const { program, programs } = ctx;

  let overview: ProgramOverview | null = null;
  if (program) {
    const { data } = await ctx.api.GET("/api/v1/programs/{id}/overview/", {
      params: { header: ctx.header, path: { id: program.id } },
    });
    overview = data ?? null;
  }
  const t = overview?.totals;
  const q = program ? `?programme=${program.id}` : "";

  return (
    <AppShell
      nav={ONG_NAV}
      activeHref="/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      spaceLabel="Espace programme"
      search={null}
      breadcrumbs={[ctx.org.name, "Accueil"]}
    >
      <PageHeader
        context={
          program ? `${ctx.org.name} · ${period(program)}` : ctx.org.name
        }
        title={program?.name ?? "Aucun programme"}
        description={
          program
            ? `${t?.cooperatives ?? 0} coopérative${(t?.cooperatives ?? 0) > 1 ? "s" : ""}${program.zone ? ` · ${program.zone}` : ""} · chiffres agrégés`
            : "PEST AI ouvre les programmes depuis sa console. Vous serez prévenu dès qu'un programme sera ouvert."
        }
        actions={
          programs.length > 1 && program ? (
            <ProgramPicker
              programs={programs}
              current={program.id}
              base="/programme"
            />
          ) : undefined
        }
      />

      {program && overview && t ? (
        <>
          <StatRow>
            <Stat
              label="Producteurs"
              value={showCount(t.producers)}
              hint={
                t.producers.masked
                  ? "Moins de 5 personnes"
                  : t.sex_known_share != null
                    ? `Sexe renseigné pour ${t.sex_known_share} %`
                    : undefined
              }
              icon={UsersRound}
            />
            <Stat
              label="Femmes"
              value={showCount(t.women)}
              hint={
                t.women_share.masked
                  ? "Moins de 5 : masqué"
                  : `${showCount(t.women_share, " %")} des producteurs`
              }
              icon={Venus}
              iconTone="gold"
            />
            <Stat
              label="Parcelles AgroID"
              value={showCount(t.agroid_parcels)}
              hint={
                t.area_ha == null
                  ? "Moins de 5 producteurs"
                  : `${showHectares(t.area_ha)} suivis`
              }
              icon={MapIcon}
            />
            <Stat
              label="Visites de conseil"
              value={showCount(t.visits_30d)}
              hint="30 derniers jours"
              icon={Footprints}
            />
          </StatRow>

          {program.status === "closed" ? (
            <p className="mt-4 rounded-2xl border border-line-strong bg-canvas px-5 py-4 text-[14px]">
              <strong>Programme clôturé</strong>
              {program.closed_at
                ? ` le ${formatDate(program.closed_at)}`
                : ""}{" "}
              : tout reste consultable, plus rien ne se modifie.{" "}
              <Link
                href={`/programme/rapports${programme ? `?programme=${programme}` : ""}`}
                className="font-semibold text-forest hover:underline"
              >
                Télécharger le rapport final
              </Link>
            </p>
          ) : null}
          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_380px]">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[16px] font-bold">
                  À surveiller
                </h2>
                <span className="text-[13px] text-muted">
                  {overview.watch.length + overview.indicator_watch.length}
                </span>
              </div>
              {overview.indicator_watch.length ? (
                <ul className="mt-3 space-y-2">
                  {overview.indicator_watch.map((w) => (
                    <li
                      key={`${w.indicator_id}-${w.kind}-${w.period_start ?? ""}`}
                    >
                      <Link
                        href={`/programme/cadre/${w.indicator_id}${programme ? `?programme=${programme}` : ""}`}
                        className="flex items-center gap-3 rounded-xl bg-warning-bg/60 px-4 py-3 hover:bg-warning-bg"
                      >
                        <AlertTriangle
                          className="size-[18px] shrink-0 text-gold-deep"
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-bold">
                            {w.code} · {w.title}
                          </span>
                          <span className="block text-[13px] text-muted">
                            {w.kind === "entry_overdue"
                              ? `Saisie en retard depuis le ${w.deadline ? formatDate(w.deadline) : "—"}`
                              : w.kind === "value_pending"
                                ? "Valeur à valider par une autre personne"
                                : w.kind === "to_enter"
                                  ? `À saisir avant le ${w.deadline ? formatDate(w.deadline) : "—"}`
                                  : "En retard sur la trajectoire"}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {overview.watch.length ? (
                <ul className="mt-3 space-y-2">
                  {overview.watch.map((w) => (
                    <li
                      key={w.organization}
                      className="flex items-center gap-3 rounded-xl bg-warning-bg/60 px-4 py-3"
                    >
                      <AlertTriangle
                        className="size-[18px] shrink-0 text-gold-deep"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-bold">
                          {w.organization}
                        </span>
                        <span className="block text-[13px] text-muted">
                          {w.kind === "no_visit"
                            ? "Aucune visite de conseil enregistrée"
                            : `Pas de visite depuis le ${w.since ? formatDate(w.since) : "—"}`}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : !overview.indicator_watch.length ? (
                <p className="mt-2 text-[14px] text-muted">
                  Rien à signaler : toutes les coopératives ont reçu une visite
                  récente et aucune saisie n&apos;attend.
                </p>
              ) : null}
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-[16px] font-bold">
                Le programme
              </h2>
              <dl className="mt-3 space-y-2 text-[14px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Période</dt>
                  <dd className="text-right font-medium">{period(program)}</dd>
                </div>
                {program.zone ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Zone</dt>
                    <dd className="text-right font-medium">{program.zone}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Coopératives</dt>
                  <dd className="font-medium">{t.cooperatives}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Statut</dt>
                  <dd>
                    <StatusDot
                      tone={program.status === "active" ? "success" : "neutral"}
                    >
                      {program.status === "active" ? "En cours" : "Clôturé"}
                    </StatusDot>
                  </dd>
                </div>
              </dl>
            </Card>
          </div>

          <Card className="mt-4 overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="font-display text-[16px] font-bold">
                Coopératives du programme
              </h2>
              <Link
                href={`/programme/cooperatives${q}`}
                className="inline-flex items-center gap-1 text-[13px] font-bold text-forest"
              >
                Voir tout <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[14px]">
                <thead>
                  <tr className="border-y border-line bg-surface text-left text-[13px] font-bold text-muted">
                    <th className="px-5 py-2.5">Coopérative</th>
                    <th className="px-3 py-2.5 text-right">Producteurs</th>
                    <th className="px-3 py-2.5 text-right">Femmes</th>
                    <th className="px-3 py-2.5 text-right">Parcelles</th>
                    <th className="px-3 py-2.5 text-right">Visites (30 j)</th>
                    <th className="px-5 py-2.5 text-right">Données</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.participants.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-line last:border-0"
                    >
                      <td className="px-5 py-3">
                        <span className="block font-bold">{r.name}</span>
                        <span className="block text-[13px] text-muted">
                          {r.commune || "Commune non renseignée"} ·{" "}
                          {SHARING_LABELS[r.data_sharing_level]?.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {showCount(r.producers)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {showCount(r.women_share, " %")}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {showCount(r.parcels)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {showCount(r.visits_30d)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Badge tone={FRESHNESS[r.freshness]?.tone ?? "neutral"}>
                          {FRESHNESS[r.freshness]?.label ?? r.freshness}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="mt-3 flex items-center gap-2 px-1 text-[13px] text-muted">
            <EyeOff className="size-4 shrink-0" aria-hidden />
            Chiffres agrégés. Un chiffre qui porte sur moins de 5 personnes est
            masqué ; aucun nom de producteur ni aucune parcelle n&apos;apparaît.
          </p>
        </>
      ) : program ? (
        <Card className="p-6 text-[14px] text-muted">
          Les chiffres du programme ne sont pas disponibles pour le moment.
        </Card>
      ) : (
        <Card className="p-6 text-[14px] text-muted">
          Votre organisation ne porte encore aucun programme sur PEST AI OS.
        </Card>
      )}
    </AppShell>
  );
}
