import {
  Building2,
  Map as MapIcon,
  Route,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import {
  PERIODS,
  bucketLabel,
  filtersQuery,
  isFiltered,
  overviewFilters,
  progressToward,
  responseTime,
  share,
} from "@/lib/overview";
import { hectares } from "@/lib/parcels";
import { formatDate, organizationInitials } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { ActivityChart } from "./activity-chart";

export const metadata: Metadata = {
  title: "Vue d'ensemble · Console d'administration",
};

const TYPE_TONE: Record<string, BadgeTone> = {
  cooperative: "brand",
  union: "brand",
  ngo: "warning",
};
const NUM = (n: number) => n.toLocaleString("fr-FR");
const COLS = "md:grid-cols-[minmax(0,2.2fr)_repeat(7,minmax(0,1fr))_100px]";

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const filters = overviewFilters(await searchParams);
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const { data, response } = await api.GET("/api/v1/platform/overview/", {
    params: { query: filters },
  });
  if (response.status === 403) redirect("/espaces?erreur=acces");
  // Filtre devenu invalide (organisation archivée, culture retirée) : on repart de la vue globale.
  if (response.status === 400) redirect("/admin");
  if (!data) throw new Error("Vue d'ensemble indisponible");

  const { totals, activity, period, options } = data;
  const filtered = isFiltered(filters);
  const typeLabel = (t: string) =>
    options.organization_types.find((o) => o.value === t)?.label ?? t;
  const orgOptions = options.organizations.filter(
    (o) => !filters.organization_type || o.group === filters.organization_type,
  );
  const periodLabel =
    PERIODS.find(([v]) => Number(v) === period.days)?.[1].toLowerCase() ?? "";
  const scope = [
    filters.organization
      ? options.organizations.find((o) => o.value === filters.organization)
          ?.label
      : null,
    !filters.organization && filters.organization_type
      ? `${typeLabel(filters.organization_type)}s`
      : null,
    filters.zone
      ? options.zones.find((o) => o.value === filters.zone)?.label
      : null,
    filters.crop
      ? options.crops.find((o) => o.value === filters.crop)?.label
      : null,
  ].filter(Boolean);
  const maxCycles = Math.max(1, ...data.crops.map((c) => c.cycles));

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={["Console d'administration", "Vue d'ensemble"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Vue d'ensemble"
        description={
          filtered
            ? `Filtré : ${scope.join(" · ")}. Activité des ${periodLabel}.`
            : `Tout le réseau : ${NUM(totals.organizations)} organisation${totals.organizations > 1 ? "s" : ""}. Activité des ${periodLabel}.`
        }
        actions={
          <Button asChild variant="gold">
            <Link href="/admin/organisations/ouvrir">
              Ouvrir une organisation
            </Link>
          </Button>
        }
      />

      {/* Filtres (formulaire GET : l'état est dans l'URL, la page est partageable) */}
      <form
        action="/admin"
        className="mt-5 flex flex-wrap items-center gap-2"
        aria-label="Filtres"
      >
        <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] font-semibold">
          <SlidersHorizontal className="size-4 text-leaf" aria-hidden />
          Filtres
        </span>
        <AutoSubmitSelect
          name="type"
          label="Type d'organisation"
          value={filters.organization_type ?? ""}
          options={[
            ["", "Type : tous"],
            ...options.organization_types.map((o): [string, string] => [
              o.value,
              o.label,
            ]),
          ]}
        />
        <AutoSubmitSelect
          name="org"
          label="Organisation"
          value={
            orgOptions.some((o) => o.value === filters.organization)
              ? (filters.organization ?? "")
              : ""
          }
          options={[
            ["", "Organisation : toutes"],
            ...orgOptions.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        <AutoSubmitSelect
          name="zone"
          label="Zone"
          value={filters.zone ?? ""}
          options={[
            ["", "Zone : toutes"],
            ...options.zones.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        <AutoSubmitSelect
          name="culture"
          label="Culture"
          value={filters.crop ?? ""}
          options={[
            ["", "Culture : toutes"],
            ...options.crops.map((o): [string, string] => [o.value, o.label]),
          ]}
        />
        <span
          aria-disabled="true"
          title="Les programmes d'ONG ne sont pas encore créés"
          className="inline-flex h-9 cursor-default items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-[13px] text-muted"
        >
          Programme : <span className="font-semibold text-ink/70">bientôt</span>
        </span>
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
        <AutoSubmitSelect
          name="periode"
          label="Période"
          value={String(period.days)}
          options={PERIODS}
        />
        {filtered ? (
          <Link
            href={
              period.days === 30 ? "/admin" : `/admin?periode=${period.days}`
            }
            className="text-[13px] font-semibold text-brand-700 hover:underline"
          >
            Effacer les filtres
          </Link>
        ) : null}
      </form>

      <StatRow>
        <Stat
          label="Organisations"
          icon={Building2}
          value={NUM(totals.organizations)}
          hint={`${NUM(totals.cooperatives)} coopérative${totals.cooperatives > 1 ? "s" : ""} ou union${totals.cooperatives > 1 ? "s" : ""} · ${NUM(totals.ngos)} ONG`}
          href="/admin/organisations"
        />
        <Stat
          label="Producteurs"
          icon={UsersRound}
          valueTone="success"
          value={NUM(totals.producers)}
          hint={
            filters.zone || filters.crop
              ? "exploitants des parcelles retenues"
              : (progressToward(totals.producers, totals.target_members) ??
                "rattachés à une organisation")
          }
        />
        <Stat
          label="Parcelles AgroID"
          icon={MapIcon}
          iconTone="gold"
          value={NUM(totals.parcels)}
          hint={
            !filters.zone && !filters.crop && totals.target_hectares
              ? `${hectares(totals.area_m2)} ha · ${progressToward(totals.area_m2 / 10_000, totals.target_hectares, "ha")}`
              : `${hectares(totals.area_m2)} ha suivis`
          }
          href={`/admin/carte${filtersQuery(filters)}`}
        />
        <Stat
          label="Agents terrain"
          icon={Route}
          iconTone="night"
          value={NUM(totals.agents)}
          hint={`${NUM(activity.agents_active)} actif${activity.agents_active > 1 ? "s" : ""} sur la période`}
          hintTone={activity.agents_active ? "success" : "muted"}
          href="/admin/agents"
        />
      </StatRow>

      {/* Activité de la période */}
      <Card className="mt-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold">
            Activité des {periodLabel}
          </h2>
          <span className="text-[12px] text-muted">
            par {period.bucket === "week" ? "semaine" : "mois"} · survolez une
            colonne pour sa valeur
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line pb-5 sm:grid-cols-3 xl:grid-cols-6">
          {[
            [
              "Visites",
              NUM(activity.visits),
              `${NUM(activity.parcels_visited)} parcelles`,
            ],
            [
              "Couverture",
              share(activity.parcels_visited, totals.parcels),
              "des parcelles visitées",
            ],
            [
              "Observations",
              NUM(activity.observations),
              "saisies sur le terrain",
            ],
            [
              "Diagnostics demandés",
              NUM(activity.diagnostics_requested),
              `${NUM(activity.diagnostics_answered)} répondus`,
            ],
            [
              "Délai médian de réponse",
              responseTime(activity.median_response_hours),
              "demande → réponse",
            ],
            [
              "En attente d'un agronome",
              NUM(activity.diagnostics_open),
              "maintenant",
            ],
          ].map(([label, value, hint]) => (
            <div key={label} className="min-w-0">
              <dt className="truncate text-[12.5px] font-semibold text-muted">
                {label}
              </dt>
              <dd className="tabular mt-1 font-mono text-[22px] leading-none font-semibold">
                {value}
              </dd>
              <dd className="mt-1 truncate text-[12px] text-muted">{hint}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <ActivityChart
            title="Visites"
            total={activity.visits}
            label={(start) => bucketLabel(start, period.bucket)}
            points={data.series.map((p) => ({
              start: p.start,
              value: p.visits,
            }))}
          />
          <ActivityChart
            title="Observations"
            total={activity.observations}
            label={(start) => bucketLabel(start, period.bucket)}
            points={data.series.map((p) => ({
              start: p.start,
              value: p.observations,
            }))}
          />
          <ActivityChart
            title="Diagnostics demandés"
            total={activity.diagnostics_requested}
            label={(start) => bucketLabel(start, period.bucket)}
            points={data.series.map((p) => ({
              start: p.start,
              value: p.diagnostics,
            }))}
          />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl p-5">
          <h2 className="text-[16px] font-semibold">Cultures en place</h2>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Cycles prévus ou en cours
          </p>
          {data.crops.length === 0 ? (
            <p className="mt-4 rounded-xl bg-surface px-4 py-6 text-center text-[13px] text-muted">
              Aucun cycle de culture en cours.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {data.crops.map((c) => (
                <li
                  key={c.code}
                  className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3 text-[13px]"
                >
                  <span className="truncate font-semibold">{c.name}</span>
                  <span className="h-2 rounded-full bg-subtle">
                    <span
                      className="block h-2 rounded-full bg-leaf"
                      style={{ width: `${(c.cycles / maxCycles) * 100}%` }}
                    />
                  </span>
                  <span className="tabular w-28 text-right font-mono text-muted">
                    {NUM(c.cycles)} cycle{c.cycles > 1 ? "s" : ""} ·{" "}
                    {NUM(c.parcels)} p.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="rounded-2xl p-5">
          <h2 className="text-[16px] font-semibold">Zones</h2>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Parcelles par zone agro-écologique (contours provisoires)
          </p>
          <ul className="mt-3 divide-y divide-line">
            {data.zones.map((z) => (
              <li
                key={z.code ?? "hors"}
                className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
              >
                {z.code ? (
                  <Link
                    href={`/admin?zone=${z.code}&periode=${period.days}`}
                    className="font-semibold hover:underline"
                  >
                    {z.name}
                  </Link>
                ) : (
                  <span className="font-semibold text-muted">{z.name}</span>
                )}
                <span className="tabular font-mono text-muted">
                  {NUM(z.parcels)} parcelle{z.parcels > 1 ? "s" : ""} ·{" "}
                  {hectares(z.area_m2)} ha · {share(z.parcels, totals.parcels)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Tableau comparatif */}
      <Card className="mt-4 overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-3">
          <h2 className="text-[16px] font-semibold">
            Comparatif par organisation
          </h2>
          <span className="text-[12px] text-muted">
            visites, observations et diagnostics : {periodLabel}
          </span>
        </div>
        {data.organizations.length === 0 ? (
          <p className="mx-5 mb-5 rounded-xl bg-surface px-4 py-6 text-center text-[13px] text-muted">
            Aucune organisation pour ces filtres.
          </p>
        ) : (
          <>
            <div
              aria-hidden
              className={cn(
                "hidden border-y border-line bg-surface px-5 py-2.5 text-right text-[12px] font-semibold text-muted md:grid md:gap-3",
                COLS,
              )}
            >
              <span className="text-left">Organisation</span>
              <span>Producteurs</span>
              <span>Parcelles</span>
              <span>Surface</span>
              <span>Agents</span>
              <span>Visites</span>
              <span>Observ.</span>
              <span>Diagn.</span>
              <span>Dernière activité</span>
            </div>
            <ul aria-label="Organisations">
              {data.organizations.map((o) => {
                const cells: [string, string][] = [
                  ["Producteurs", NUM(o.producers)],
                  ["Parcelles", NUM(o.parcels)],
                  ["Surface", `${hectares(o.area_m2)} ha`],
                  ["Agents", NUM(o.agents)],
                  ["Visites", NUM(o.visits)],
                  ["Observations", NUM(o.observations)],
                  ["Diagnostics", NUM(o.diagnostics)],
                ];
                return (
                  <li
                    key={o.id}
                    className={cn(
                      "grid items-center gap-3 border-b border-line px-5 py-3 last:border-0",
                      COLS,
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-subtle font-display text-[11px] font-bold">
                        {organizationInitials(o.name)}
                      </span>
                      <span className="min-w-0">
                        <Link
                          href={`/admin?org=${o.id}&periode=${period.days}`}
                          className="block truncate text-[14px] font-semibold hover:underline"
                          title="Filtrer sur cette organisation"
                        >
                          {o.short_name || o.name}
                        </Link>
                        <span className="mt-0.5 flex items-center gap-2">
                          <Badge
                            tone={TYPE_TONE[o.organization_type] ?? "neutral"}
                          >
                            {o.type_label}
                          </Badge>
                          {o.status !== "active" ? (
                            <span className="text-[12px] text-muted">
                              {o.status === "pending"
                                ? "en attente"
                                : "inactive"}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-muted">
                          {o.lead_agronomist
                            ? `Référent : ${o.lead_agronomist}`
                            : "Sans agronome référent"}
                        </span>
                      </span>
                    </span>
                    <dl className="grid grid-cols-4 gap-2 text-[12.5px] md:contents">
                      {cells.map(([label, value]) => (
                        <div key={label} className="md:text-right">
                          <dt className="text-muted md:sr-only">{label}</dt>
                          <dd
                            className={cn(
                              "tabular font-mono",
                              value === "0" || value === "0 ha"
                                ? "text-muted"
                                : "font-semibold",
                            )}
                          >
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <span className="tabular font-mono text-[12.5px] text-muted md:text-right">
                      <span className="font-sans md:hidden">
                        Dernière activité :{" "}
                      </span>
                      {o.last_activity ? formatDate(o.last_activity) : "aucune"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </AppShell>
  );
}
