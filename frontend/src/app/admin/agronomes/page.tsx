import { employerLabel } from "@/lib/employers";
import { CircleCheck, CircleDashed, ShieldCheck, Wheat } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi, getMe } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import { ProgrammeDialog } from "./programme-dialog";
import { cn } from "@/lib/utils";

import {
  type AgentRow,
  ManageAgentDialog,
  NewAgentDialog,
  type OrganizationOption,
} from "../agents/agent-dialogs";
import {
  type Choice,
  type LeadChoice,
  SpecialtiesDialog,
} from "./specialties-dialog";

type Opened = { context: string; title: string; description?: string; node: React.ReactNode };

export const metadata: Metadata = {
  title: "Agronomes · Console d'administration",
};

const STATUS = {
  active: { label: "Actif", tone: "success" },
  invited: { label: "Affecté, en attente", tone: "warning" },
  suspended: { label: "Suspendu", tone: "danger" },
  revoked: { label: "Retiré", tone: "neutral" },
} as const;

const GRID =
  "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_150px_170px]";
const MAX_ORG_PAGES = 20;

/**
 * Agronomes, créés et affectés par PEST AI (01/12/2026). Affectation à PEST AI : revue des
 * diagnostics et tenue de la base de connaissances ; à une coopérative : suivi de son terrain.
 */
export default async function AdminAgronomistsPage({
  searchParams,
}: {
  searchParams: Promise<{ organisation?: string; principal?: string; formulaire?: string }>;
}) {
  // Lot 35 : un formulaire de la console s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const sp = await searchParams;
  const filter = sp.organisation ?? "";
  const newPrincipal = /^[0-9a-f-]{36}$/.test(sp.principal ?? "") ? (sp.principal as string) : null;
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();

  const organizations: (OrganizationOption & { pestAi: boolean })[] = [];
  for (let page = 1; page <= MAX_ORG_PAGES; page++) {
    const { data } = await api.GET("/api/v1/platform/organizations/", {
      params: { query: { page } },
    });
    if (!data) break;
    for (const o of data.results) {
      if (!o.is_archived && o.status !== "closed") {
        const pestAi = o.organization_type === "pest_ai";
        organizations.push({
          id: o.id,
          name: pestAi
            ? `${o.name} (revue des diagnostics)`
            : o.short_name
              ? `${o.name} (${o.short_name})`
              : o.name,
          pestAi,
        });
      }
    }
    if (!data.next) break;
  }
  organizations.sort(
    (a, b) =>
      Number(b.pestAi) - Number(a.pestAi) || a.name.localeCompare(b.name, "fr"),
  );

  const [list, profiles, crops, zones] = await Promise.all([
    api.GET("/api/v1/platform/agronomists/", {
      params: { query: filter ? { organization: filter } : {} },
    }),
    api.GET("/api/v1/platform/agronomist-profiles/"),
    api.GET("/api/v1/knowledge/crops/"),
    api.GET("/api/v1/knowledge/zones/"),
  ]);
  if (list.response.status === 403) redirect("/espaces?erreur=acces");
  const rows = list.data?.results ?? [];
  const byUser = new Map((profiles.data ?? []).map((p) => [p.user, p]));
  const cropChoices: Choice[] = (crops.data ?? [])
    .filter((c) => c.is_active)
    .map((c) => ({ code: c.code, name: c.name_fr }));
  const zoneChoices: Choice[] = (zones.data ?? []).map((z) => ({
    code: z.code,
    name: z.name,
  }));
  const cropName = Object.fromEntries(cropChoices.map((c) => [c.code, c.name]));
  const zoneName = Object.fromEntries(zoneChoices.map((z) => [z.code, z.name]));
  const pestAiIds = new Set(
    organizations.filter((o) => o.pestAi).map((o) => o.id),
  );
  const reviewers = new Set(
    rows
      .filter((r) => pestAiIds.has(r.organization.id) && r.status === "active")
      .map((r) => r.user.id),
  );
  const people = new Set(rows.map((r) => r.user.id));
  const personName = new Map(
    rows.map((r) => [r.user.id, `${r.user.first_name} ${r.user.last_name}`]),
  );
  const leadOf = new Map<string, string>();
  for (const p of profiles.data ?? [])
    for (const orgId of p.organizations ?? [])
      leadOf.set(orgId, personName.get(p.user) ?? "un autre agronome");
  const leadChoices: LeadChoice[] = organizations
    .filter((o) => !o.pestAi)
    .map((o) => ({
      code: o.id,
      name: o.name,
      currentLead: leadOf.get(o.id) ?? null,
    }));
  const orgName = Object.fromEntries(organizations.map((o) => [o.id, o.name]));

  const specialtiesProps = (a: (typeof rows)[number]) => {
    const profile = byUser.get(a.user.id);
    const pestAi = pestAiIds.has(a.organization.id);
    return {
      userId: a.user.id,
      name: `${a.user.first_name} ${a.user.last_name}`,
      value: {
        title: profile?.title ?? "",
        crops: profile?.crops ?? [],
        zones: profile?.zones ?? [],
        organizations: profile?.organizations ?? [],
        principal: profile?.principal ?? false,
        pending: profile?.pending_organizations ?? [],
      },
      crops: cropChoices,
      zones: zoneChoices,
      leadChoices: pestAi && reviewers.has(a.user.id) ? leadChoices : undefined,
    };
  };
  const reviewed = rows.find((r) => r.user.id === formulaire);
  const back = { back: "/admin/agronomes" };
  const opened: Opened | null =
    formulaire === "nouvel-agronome"
      ? {
          context: "Agronomes",
          title: "Nouvel agronome",
          description:
            "Affecté à PEST AI pour valider les diagnostics, ou à une coopérative pour en suivre le terrain.",
          node: <NewAgentDialog organizations={organizations} kind="agronomist" page={back} />,
        }
      : reviewed
        ? {
            context: "Agronomes",
            title: `Spécialités · ${reviewed.user.first_name} ${reviewed.user.last_name}`,
            description: "Fonction, cultures et zones suivies ; pour l'équipe PEST AI, coopératives dont il est référent.",
            node: <SpecialtiesDialog {...specialtiesProps(reviewed)} page={back} />,
          }
        : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/agronomes"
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
      breadcrumbs={["Console d'administration", "Agronomes"]}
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
        context="Plateforme PEST AI · Console d'administration"
        title="Agronomes"
        description="Affectés à PEST AI, ils valident les diagnostics et la base de connaissances. Affectés à une coopérative, ils en suivent le terrain. Leurs cultures et zones orientent leur file et leurs alertes."
        actions={
          <NewAgentDialog organizations={organizations} kind="agronomist" href="/admin/agronomes?formulaire=nouvel-agronome" />
        }
      />

      {newPrincipal ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl bg-forest px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px]">
            <strong>{personName.get(newPrincipal) ?? "Cet agronome"}</strong> est maintenant agronome principal.
            Lui attribuer des tâches du plan de démarrage 2027 ?
          </p>
          <span className="flex shrink-0 gap-2">
            <Button asChild variant="gold">
              <Link href={`/admin/programme/plan?a=${newPrincipal}`}>Ouvrir le plan de démarrage</Link>
            </Button>
            <Button asChild variant="ghost" className="text-white hover:bg-white/10">
              <Link href="/admin/agronomes">Plus tard</Link>
            </Button>
          </span>
        </div>
      ) : null}

      <StatRow>
        <Stat label="Agronomes" icon={Wheat} value={String(people.size)} />
        <Stat
          label="Valident pour PEST AI"
          icon={ShieldCheck}
          valueTone="success"
          value={String(reviewers.size)}
        />
        <Stat
          label="Affectations actives"
          icon={CircleCheck}
          value={String(rows.filter((r) => r.status === "active").length)}
        />
        <Stat
          label="En attente d'activation"
          icon={CircleDashed}
          iconTone="gold"
          valueTone="warning"
          value={String(rows.filter((r) => r.status === "invited").length)}
        />
      </StatRow>

      <form
        className="mt-5 flex flex-wrap items-end gap-2"
        action="/admin/agronomes"
      >
        <label className="space-y-1.5">
          <span className="block text-[13px] font-medium">Organisation</span>
          <select
            name="organisation"
            defaultValue={filter}
            className="h-10 min-w-[260px] rounded-lg border border-field bg-canvas px-3 text-[14px]"
          >
            <option value="">Toutes</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-10 rounded-lg border border-line bg-canvas px-4 text-[14px] font-semibold"
        >
          Filtrer
        </button>
        {filter ? (
          <Link
            href="/admin/agronomes"
            className="h-10 px-2 text-[14px] leading-10 text-muted underline"
          >
            Effacer
          </Link>
        ) : null}
      </form>

      <Card className="mt-4 overflow-hidden rounded-2xl">
        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-[16px] font-semibold">
              Aucun agronome
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Créez un agronome et affectez-le à PEST AI pour qu&apos;il valide
              les diagnostics.
            </p>
          </div>
        ) : (
          <>
            <div
              aria-hidden
              className={cn(
                "hidden gap-4 border-b border-line bg-surface px-5 py-3 text-[12px] font-semibold text-muted md:grid",
                GRID,
              )}
            >
              <span>Agronome</span>
              <span>Affectation</span>
              <span>Cultures et zones</span>
              <span>Statut</span>
              <span />
            </div>
            <ul aria-label="Agronomes">
              {rows.map((a) => {
                const status =
                  STATUS[a.status as keyof typeof STATUS] ?? STATUS.invited;
                const profile = byUser.get(a.user.id);
                const pestAi = pestAiIds.has(a.organization.id);
                const row: AgentRow = {
                  id: a.id,
                  firstName: a.user.first_name,
                  lastName: a.user.last_name,
                  phone: a.user.phone_number,
                  email: a.user.email ?? "",
                  status: a.status,
                  organization:
                    a.organization.short_name || a.organization.name,
                  accountActivated: a.user.account_activated,
                  employer: a.employer,
                };
                const specialties = [
                  ...(profile?.crops ?? []).map((c) => cropName[c] ?? c),
                  ...(profile?.zones ?? []).map((z) => zoneName[z] ?? z),
                ];
                return (
                  <li
                    key={a.id}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3.5 last:border-0 sm:px-5 md:gap-4",
                      GRID,
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold">
                        {a.user.first_name} {a.user.last_name}
                      </span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {a.user.email || "E-mail à renseigner"}
                      </span>
                      <span className="tabular block font-mono text-[12.5px] text-muted">
                        {formatPhone(a.user.phone_number)}
                      </span>
                      {profile?.title ? (
                        <span className="block truncate text-[12.5px] text-muted">
                          {profile.title}
                        </span>
                      ) : null}
                    </span>
                    <span className="col-start-1 flex min-w-0 items-center gap-2 text-[14px] md:col-start-auto">
                      <span className="truncate">{row.organization}</span>
                      {pestAi ? (
                        <span className="shrink-0 rounded-md bg-deep px-2 py-0.5 text-[11.5px] font-bold text-gold">
                          {profile?.principal ? "Principal" : "Valide"}
                        </span>
                      ) : null}
                    </span>
                    <span className="col-start-1 text-[13px] text-muted md:col-start-auto">
                      {specialties.length
                        ? specialties.join(" · ")
                        : "À renseigner"}
                      <span className="mt-0.5 block text-[12px]">
                        Employeur : {employerLabel(a.employer)}
                      </span>
                      {pestAi && profile?.organizations?.length ? (
                        <span className="mt-0.5 block text-ink">
                          Référent :{" "}
                          {profile.organizations
                            .map((id) => orgName[id] ?? "organisation")
                            .join(", ")}
                        </span>
                      ) : null}
                    </span>
                    <span className="col-start-1 md:col-start-auto">
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    </span>
                    <span className="col-start-2 row-span-4 row-start-1 flex justify-end gap-1 md:col-start-auto md:row-span-1 md:row-start-auto">
                      <SpecialtiesDialog
                        {...specialtiesProps(a)}
                        href={`/admin/agronomes?formulaire=${a.user.id}`}
                      />
                      {pestAi && a.status !== "revoked" ? (
                        <ProgrammeDialog
                          userId={a.user.id}
                          name={a.user.first_name || "l'agronome"}
                        />
                      ) : null}
                      <ManageAgentDialog agent={row} kind="agronomist" />
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
      </>
      )}
    </AppShell>
  );
}
