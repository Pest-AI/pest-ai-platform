import {
  BellRing,
  Columns3,
  FileSpreadsheet,
  Phone,
  PhoneOff,
  Rows3,
  Search,
  Sprout,
  UserRound,
  X,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import {
  type Prospect,
  type ProspectFilters,
  SECTORS,
  STAGES,
  activeFilterCount,
  apiQuery,
  filtersHref,
  isDue,
  prospectInitials,
  readFilters,
  sectorLabel,
  shortName,
  stageInfo,
} from "@/lib/prospects";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { KanbanBoard } from "./kanban-board";

export const metadata: Metadata = {
  title: "Répertoire des coopératives · Console d'administration",
};

export default async function ProspectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const f = readFilters(await searchParams);
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  // Le Kanban montre toutes les étapes : le filtre d'étape ne s'applique qu'à la liste.
  const [summaryResult, listResult] = await Promise.all([
    api.GET("/api/v1/platform/prospects/summary/"),
    api.GET("/api/v1/platform/prospects/", {
      params: { query: apiQuery(f, f.view === "liste") },
    }),
  ]);
  if (summaryResult.response.status === 403) redirect("/espaces?erreur=acces");
  const summary = summaryResult.data;
  const prospects = listResult.data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const team = summary?.team ?? [];
  const stageCounts = Object.fromEntries((summary?.by_stage ?? []).map((s) => [s.key, s.count]));
  const departments = (summary?.by_department ?? []).map((d) => d.key);
  const filtered = activeFilterCount(f) > 0;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/repertoire"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", "Répertoire des coopératives"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Répertoire des coopératives"
        description="Coopératives immatriculées à rencontrer pour déployer PEST AI. Visible seulement par l'équipe PEST AI."
        actions={
          <Button asChild variant="gold">
            <Link href="/admin/repertoire/importer">
              <FileSpreadsheet aria-hidden />
              Importer un registre
            </Link>
          </Button>
        }
      />

      {!summary || summary.total === 0 ? (
        <EmptyDirectory />
      ) : (
        <>
          <StatRow>
            <Stat
              label="Coopératives agricoles"
              icon={Sprout}
              value={String(summary.farming)}
              hint={`sur ${summary.total} au registre`}
            />
            <Stat
              label="Présidentes"
              icon={UserRound}
              iconTone="gold"
              value={String(summary.women_led)}
              hint={summary.farming ? `${Math.round((summary.women_led / summary.farming) * 100)} % des coopératives` : undefined}
            />
            <Stat
              label="Avec téléphone"
              icon={Phone}
              value={String(summary.with_phone)}
              hint={`${summary.farming - summary.with_phone} sans numéro`}
            />
            <Stat
              label="À relancer"
              icon={BellRing}
              iconTone={summary.due ? "gold" : "night"}
              valueTone={summary.due ? "warning" : undefined}
              value={String(summary.due)}
              hint="aujourd'hui ou en retard"
              hintTone={summary.due ? "warning" : undefined}
            />
          </StatRow>

          <Funnel counts={stageCounts} total={summary.farming} filters={f} />

          <Toolbar
            filters={f}
            count={prospects.length}
            team={team}
            departments={departments}
            filtered={filtered}
          />

          {f.view === "kanban" ? (
            <KanbanBoard prospects={prospects} today={today} />
          ) : (
            <ProspectTable prospects={prospects} today={today} filtered={filtered} filters={f} />
          )}
        </>
      )}
    </AppShell>
  );
}

function EmptyDirectory() {
  return (
    <Card className="mt-2 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
        <FileSpreadsheet className="size-7" aria-hidden />
      </span>
      <h2 className="mt-5 font-display text-[20px] font-bold">Le répertoire est vide</h2>
      <p className="mt-2 max-w-md text-[14px] text-muted">
        Importez le registre des coopératives immatriculées (DRDR, chambre de commerce…) pour
        préparer les appels et les visites de l&apos;équipe.
      </p>
      <Button asChild variant="gold" className="mt-6">
        <Link href="/admin/repertoire/importer">Importer un registre</Link>
      </Button>
    </Card>
  );
}

/** Entonnoir de prospection : une barre par étape, cliquable pour filtrer la liste. */
function Funnel({
  counts,
  total,
  filters,
}: {
  counts: Record<string, number>;
  total: number;
  filters: ProspectFilters;
}) {
  return (
    <Card className="mt-5 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[15px] font-bold">Où en est la prospection</h2>
        <p className="text-[12px] text-muted">Coopératives agricoles, d&apos;élevage et de transformation</p>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
        {STAGES.map((s) =>
          counts[s.key] ? (
            <span
              key={s.key}
              className={cn("h-full border-r-2 border-canvas last:border-0", s.bar)}
              style={{ width: `${((counts[s.key] ?? 0) / Math.max(total, 1)) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((s) => {
          const active = filters.stage === s.key;
          return (
            <li key={s.key}>
              <Link
                href={filtersHref(filters, { stage: active ? "" : s.key, view: "liste" })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "block rounded-xl border px-3 py-2.5 transition-colors",
                  active ? "border-forest bg-brand-50" : "border-line hover:border-line-strong hover:bg-surface",
                )}
              >
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                  <span className={cn("size-2 rounded-full", s.dot)} aria-hidden />
                  {s.label}
                </span>
                <span className="tabular mt-1 block font-mono text-[22px] leading-7 font-semibold text-ink">
                  {counts[s.key] ?? 0}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Toolbar({
  filters: f,
  count,
  team,
  departments,
  filtered,
}: {
  filters: ProspectFilters;
  count: number;
  team: { id: string; first_name: string; last_name: string }[];
  departments: string[];
  filtered: boolean;
}) {
  return (
    <form
      action="/admin/repertoire"
      role="search"
      className="mt-5 space-y-3 rounded-2xl bg-canvas p-3.5 shadow-card"
    >
      {f.view === "kanban" ? <input type="hidden" name="vue" value="kanban" /> : null}
      {f.stage && f.view === "liste" ? <input type="hidden" name="etape" value={f.stage} /> : null}
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <label htmlFor="prospect-q" className="sr-only">
            Rechercher
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="prospect-q"
            name="q"
            defaultValue={f.q}
            placeholder="Coopérative, président·e, commune, téléphone"
            className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-[14px] placeholder:text-muted focus:border-leaf focus:bg-canvas focus:ring-2 focus:ring-leaf/15 focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-3 md:justify-end">
          <span className="text-[13px] text-muted">
            <strong className="tabular font-mono font-semibold text-ink">{count}</strong> coopérative
            {count > 1 ? "s" : ""}
          </span>
          <span className="inline-flex rounded-xl bg-subtle p-1">
            {(
              [
                ["liste", "Liste", Rows3],
                ["kanban", "Kanban", Columns3],
              ] as const
            ).map(([key, label, Icon]) => (
              <Link
                key={key}
                href={filtersHref(f, { view: key })}
                aria-current={f.view === key ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                  f.view === key ? "bg-canvas text-forest shadow-card" : "text-muted hover:text-ink",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            ))}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <AutoSubmitSelect
          name="filiere"
          label="Filière"
          value={f.sector}
          options={[
            ["", "Filières agricoles"],
            ...SECTORS.map((s) => [s.key, s.label] as [string, string]),
            ["all", "Toutes les filières"],
          ]}
        />
        <AutoSubmitSelect
          name="departement"
          label="Département"
          value={f.department}
          options={[["", "Tous les départements"], ...departments.map((d) => [d, d] as [string, string])]}
        />
        <AutoSubmitSelect
          name="suivi"
          label="Suivi par"
          value={f.owner}
          options={[
            ["", "Toute l'équipe"],
            ["moi", "Suivies par moi"],
            ["personne", "Sans responsable"],
            ...team.map((t) => [t.id, `${t.first_name} ${t.last_name}`] as [string, string]),
          ]}
        />
        <AutoSubmitSelect
          name="telephone"
          label="Téléphone"
          value={f.phone === "with" ? "avec" : f.phone === "without" ? "sans" : ""}
          options={[
            ["", "Avec ou sans téléphone"],
            ["avec", "Avec téléphone"],
            ["sans", "Sans téléphone"],
          ]}
        />
        <ToggleChip href={filtersHref(f, { women: !f.women })} active={f.women} label="Présidées par une femme" />
        <ToggleChip href={filtersHref(f, { due: !f.due })} active={f.due} label="À relancer" />
        {filtered ? (
          <Link
            href={filtersHref({ ...f, q: "", stage: "", sector: "", department: "", women: false, phone: "", owner: "", due: false })}
            className="ml-auto inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[13px] font-semibold text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="size-4" aria-hidden />
            Effacer les filtres
          </Link>
        ) : null}
      </div>
    </form>
  );
}

function ToggleChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 items-center rounded-xl border px-3 text-[13px] font-medium transition-colors",
        active ? "border-forest bg-brand-50 text-forest" : "border-line bg-surface text-ink hover:border-line-strong",
      )}
    >
      {label}
    </Link>
  );
}

function ProspectTable({
  prospects,
  today,
  filtered,
  filters,
}: {
  prospects: Prospect[];
  today: string;
  filtered: boolean;
  filters: ProspectFilters;
}) {
  return (
    <Card className="mt-4 overflow-hidden rounded-2xl">
      {prospects.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="font-display text-[16px] font-semibold">Aucune coopérative</p>
          <p className="mt-1 text-[13px] text-muted">
            {filtered ? "Aucune fiche ne correspond à ces filtres." : "Importez un registre pour commencer."}
          </p>
          {filters.stage ? (
            <Link href={filtersHref(filters, { stage: "" })} className="mt-3 inline-block text-[13px] font-semibold text-forest hover:underline">
              Voir toutes les étapes
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div
            aria-hidden
            className="hidden border-b border-line bg-surface px-5 py-3 text-[12px] font-semibold text-muted lg:grid lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1.4fr)_150px_170px_minmax(0,1.3fr)] lg:gap-4"
          >
            <span>Coopérative</span>
            <span>Président·e</span>
            <span>Téléphone</span>
            <span>Étape</span>
            <span>Prochaine action</span>
          </div>
          <ul aria-label="Coopératives du répertoire">
            {prospects.map((p) => {
              const stage = stageInfo(p.stage);
              const due = isDue(p.next_action_on, today) && !["opened", "declined"].includes(p.stage);
              return (
                <li
                  key={p.id}
                  className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 border-b border-line px-4 py-3.5 transition-colors last:border-0 hover:bg-surface/70 sm:px-5 lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1.4fr)_150px_170px_minmax(0,1.3fr)] lg:items-center lg:gap-4"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 font-display text-[12px] font-bold text-forest">
                      {prospectInitials(p.name)}
                    </span>
                    <span className="min-w-0">
                      <Link
                        href={`/admin/repertoire/${p.id}`}
                        className="block truncate text-[14px] font-semibold after:absolute after:inset-0 hover:text-forest"
                        title={p.name}
                      >
                        {shortName(p.name)}
                      </Link>
                      <span className="block truncate text-[12px] text-muted">
                        {sectorLabel(p.sector)} · {[p.commune?.name ?? p.commune_name, p.department_name].filter(Boolean).join(", ") || "Localité non indiquée"}
                      </span>
                    </span>
                  </span>
                  <span className="col-start-1 min-w-0 pl-[52px] text-[13px] lg:col-start-auto lg:pl-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate">{p.president_name || "—"}</span>
                      {p.president_sex === "F" ? (
                        <span className="rounded-md bg-gold/20 px-1.5 text-[11px] font-bold text-[#8a5a00]">F</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="col-start-1 pl-[52px] text-[13px] lg:col-start-auto lg:pl-0">
                    {p.do_not_contact ? (
                      <span className="inline-flex items-center gap-1 text-danger">
                        <PhoneOff className="size-3.5" aria-hidden />
                        Ne pas appeler
                      </span>
                    ) : p.phone ? (
                      <span className="tabular font-mono">{formatPhone(p.phone)}</span>
                    ) : (
                      <span className="text-muted">Sans numéro</span>
                    )}
                  </span>
                  <span className="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto">
                    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold whitespace-nowrap", stage.soft)}>
                      <span className={cn("size-1.5 rounded-full", stage.key === "opened" ? "bg-gold" : stage.dot)} aria-hidden />
                      {stage.label}
                    </span>
                  </span>
                  <span className="col-start-1 min-w-0 pl-[52px] text-[13px] lg:col-start-auto lg:pl-0">
                    {p.next_action || p.next_action_on ? (
                      <span className={cn("block truncate", due ? "font-semibold text-[#8a5a00]" : "text-ink")}>
                        {p.next_action_on ? `${formatDate(p.next_action_on)} · ` : ""}
                        {p.next_action || "À relancer"}
                      </span>
                    ) : (
                      <span className="text-muted">
                        {p.last_contact_at ? `Dernier contact le ${formatDate(p.last_contact_at)}` : "Aucun échange"}
                      </span>
                    )}
                    {p.owner ? (
                      <span className="block truncate text-[12px] text-muted">
                        Suivie par {p.owner.first_name} {p.owner.last_name}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}
