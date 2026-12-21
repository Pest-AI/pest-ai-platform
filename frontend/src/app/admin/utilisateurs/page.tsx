import { Search } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi, getMe } from "@/lib/api/client";
import { employerLabel } from "@/lib/employers";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import { type PlatformPerson, filterPeople, peopleCounts } from "@/lib/platform-people";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { type AgentRow, ManageAgentDialog, NewAgentDialog, type OrganizationOption } from "../agents/agent-dialogs";

type Opened = { context: string; title: string; description?: string; node: React.ReactNode };

export const metadata: Metadata = { title: "Utilisateurs et accès · Console d'administration" };

const STATUS = {
  active: { label: "Actif", tone: "success" },
  invited: { label: "Invité", tone: "warning" },
  suspended: { label: "Suspendu", tone: "danger" },
  revoked: { label: "Retiré", tone: "neutral" },
} as const;

const PROFILES = [
  ["", "Tous"],
  ["agent", "Agents terrain"],
  ["agronomist", "Agronomes"],
] as const;
const STATUSES = [
  ["", "Tous les accès"],
  ["active", "Actifs"],
  ["invited", "Invités"],
  ["suspended", "Suspendus"],
] as const;

const GRID = "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_110px_84px]";
const MAX_ORG_PAGES = 20;

/**
 * Utilisateurs et accès (lot 23D, maquette « Console · Utilisateurs et accès ») : une seule liste
 * des personnes que PEST AI affecte aux organisations (agents terrain, agronomes), avec filtres
 * par profil et par accès, recherche, invitation et gestion (suspendre, réactiver, retirer,
 * employeur). Les spécialités des agronomes restent dans l'onglet Agronomes.
 */
export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // Lot 35 : un formulaire de la console s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const params = await searchParams;
  const profile = PROFILES.some(([v]) => v === params.profil) ? (params.profil ?? "") : "";
  const status = STATUSES.some(([v]) => v === params.acces) ? (params.acces ?? "") : "";
  const q = (params.q ?? "").trim().slice(0, 60);
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();

  const organizations: (OrganizationOption & { pestAi: boolean })[] = [];
  for (let page = 1; page <= MAX_ORG_PAGES; page++) {
    const { data } = await api.GET("/api/v1/platform/organizations/", { params: { query: { page } } });
    if (!data) break;
    for (const o of data.results) {
      if (!o.is_archived && o.status !== "closed") {
        const pestAi = o.organization_type === "pest_ai";
        organizations.push({
          id: o.id,
          name: pestAi ? `${o.name} (revue des diagnostics)` : o.short_name ? `${o.name} (${o.short_name})` : o.name,
          pestAi,
        });
      }
    }
    if (!data.next) break;
  }

  const [agentsResult, agronomistsResult] = await Promise.all([
    api.GET("/api/v1/platform/agents/", { params: { query: {} } }),
    api.GET("/api/v1/platform/agronomists/", { params: { query: {} } }),
  ]);
  if (agentsResult.response.status === 403) redirect("/espaces?erreur=acces");

  const people: PlatformPerson[] = [
    ...(agentsResult.data?.results ?? []).map((a) => ({ kind: "agent" as const, ...a })),
    ...(agronomistsResult.data?.results ?? []).map((a) => ({ kind: "agronomist" as const, ...a })),
  ];
  const counts = peopleCounts(people);
  const shown = filterPeople(people, { profile, status, q });

  const href = (extra: Record<string, string>) => {
    const merged = { profil: profile, acces: status, q, ...extra };
    const search = new URLSearchParams(Object.entries(merged).filter(([, v]) => v));
    return `/admin/utilisateurs${search.size ? `?${search}` : ""}`;
  };

  const back = { back: "/admin/utilisateurs" };
  const opened: Opened | null =
    formulaire === "agent"
      ? {
          context: "Utilisateurs et accès",
          title: "Nouvel agent terrain",
          description: "Créé par PEST AI et affecté à une coopérative.",
          node: <NewAgentDialog organizations={organizations.filter((o) => !o.pestAi)} page={back} />,
        }
      : formulaire === "agronome"
        ? {
            context: "Utilisateurs et accès",
            title: "Nouvel agronome",
            description:
              "Affecté à PEST AI pour valider les diagnostics, ou à une coopérative pour en suivre le terrain.",
            node: <NewAgentDialog organizations={organizations} kind="agronomist" page={back} />,
          }
        : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/utilisateurs"
      workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", "Utilisateurs et accès"]}
      spaceLabel="Console Admin"
      search={null}
    >
      {opened ? (
        <>
          <PageHeader context={opened.context} title={opened.title} description={opened.description} />
          {opened.node}
        </>
      ) : (
      <>
      <PageHeader
        title="Utilisateurs et accès"
        description="Les personnes que PEST AI affecte aux coopératives et aux ONG : leur profil, leur affectation, leur employeur et leur accès."
        actions={
          <>
            <NewAgentDialog organizations={organizations.filter((o) => !o.pestAi)} href="/admin/utilisateurs?formulaire=agent" />
            <NewAgentDialog organizations={organizations} kind="agronomist" href="/admin/utilisateurs?formulaire=agronome" />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Profil" className="flex flex-wrap gap-1 rounded-full bg-canvas p-1 shadow-card">
          {PROFILES.map(([value, label]) => {
            const active = value === profile;
            const n = value ? counts[value as "agent" | "agronomist"] : counts.all;
            return (
              <Link
                key={label}
                href={href({ profil: value })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors",
                  active ? "bg-forest font-bold text-white" : "font-medium hover:bg-surface",
                )}
              >
                {label}
                <span className={cn("tabular font-mono text-[12px]", active ? "text-gold" : "text-muted")}>{n}</span>
              </Link>
            );
          })}
        </nav>
        <form action="/admin/utilisateurs" role="search" className="ml-auto flex flex-wrap items-center gap-2">
          {profile ? <input type="hidden" name="profil" value={profile} /> : null}
          <label htmlFor="acces" className="sr-only">
            Accès
          </label>
          <select
            id="acces"
            name="acces"
            defaultValue={status}
            className="h-10 rounded-full border border-line bg-canvas px-4 text-[14px]"
          >
            {STATUSES.map(([v, l]) => (
              <option key={l} value={v}>
                {l}
                {v ? ` (${counts.status[v] ?? 0})` : ""}
              </option>
            ))}
          </select>
          <span className="relative">
            <label htmlFor="q" className="sr-only">
              Rechercher
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Nom, téléphone ou e-mail"
              className="h-10 w-64 rounded-full border border-line bg-canvas pr-4 pl-10 text-[14px]"
            />
          </span>
          <button type="submit" className="h-10 rounded-full bg-forest px-4 text-[14px] font-bold text-white hover:bg-brand-700">
            Filtrer
          </button>
        </form>
      </div>

      <Card className="mt-4 overflow-hidden">
        {shown.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-[17px] font-bold">Personne ne correspond</p>
            <p className="mt-1 text-[13px] text-muted">
              {people.length ? "Changez de filtre ou de recherche." : "Invitez un agent terrain ou un agronome."}
            </p>
          </div>
        ) : (
          <>
            <div
              aria-hidden
              className={cn("hidden gap-4 border-b border-line px-6 py-3 text-[12px] font-semibold text-muted lg:grid", GRID)}
            >
              <span>Personne</span>
              <span>Profil</span>
              <span>Affectation</span>
              <span>Employeur</span>
              <span>Accès</span>
              <span />
            </div>
            <ul aria-label="Utilisateurs">
              {shown.map((a) => {
                const st = STATUS[a.status as keyof typeof STATUS] ?? STATUS.invited;
                const row: AgentRow = {
                  id: a.id,
                  email: a.user.email ?? undefined,
                  firstName: a.user.first_name,
                  lastName: a.user.last_name,
                  phone: a.user.phone_number,
                  status: a.status,
                  organization: a.organization.short_name || a.organization.name,
                  accountActivated: a.user.account_activated,
                  employer: a.employer,
                };
                const initials = `${a.user.first_name.charAt(0)}${a.user.last_name.charAt(0)}`.toUpperCase();
                return (
                  <li
                    key={`${a.kind}-${a.id}`}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3.5 last:border-0 hover:bg-surface/60 sm:px-6 lg:gap-4",
                      GRID,
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-[12px] font-bold text-forest">
                        {initials}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold">
                          {a.user.first_name} {a.user.last_name}
                        </span>
                        <span className="tabular block truncate text-[12.5px] text-muted">
                          {a.kind === "agronomist" && a.user.email ? a.user.email : formatPhone(a.user.phone_number)}
                          {a.kind === "agronomist" ? ", Web OS" : ", app terrain"}
                        </span>
                      </span>
                    </span>
                    <span className="col-start-1 text-[14px] lg:col-start-auto">
                      {a.kind === "agent" ? "Agent terrain" : "Agronome"}
                    </span>
                    <span className="col-start-1 min-w-0 truncate text-[14px] lg:col-start-auto">
                      {row.organization}
                      {!a.user.account_activated ? (
                        <span className="block text-[12px] text-muted">Compte pas encore activé</span>
                      ) : null}
                    </span>
                    <span className="col-start-1 text-[14px] lg:col-start-auto">{employerLabel(a.employer)}</span>
                    <span className="col-start-1 lg:col-start-auto">
                      <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      <span className="tabular mt-1 hidden font-mono text-[11.5px] text-muted lg:block">
                        {formatDate(a.joined_at ?? a.created_at)}
                      </span>
                    </span>
                    <span className="col-start-2 row-span-5 row-start-1 text-right lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                      <ManageAgentDialog agent={row} kind={a.kind} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
      <p className="mt-3 text-[12.5px] text-muted">
        Les gérants et administrateurs de chaque coopérative sont invités depuis sa fiche Organisation ; les comptes
        producteurs se gèrent depuis la fiche du producteur.
      </p>
      </>
      )}
    </AppShell>
  );
}
