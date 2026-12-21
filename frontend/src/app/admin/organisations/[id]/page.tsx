import { FileText, Mail, MapPin, Phone, UserRound } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { employerLabel } from "@/lib/employers";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import {
  ORGANIZATION_STATUS,
  ORGANIZATION_TYPE_LABELS,
  formatDate,
} from "@/lib/spaces";
import { cn } from "@/lib/utils";

import {
  type AgentRow,
  ManageAgentDialog,
  NewAgentDialog,
} from "../../agents/agent-dialogs";
import { DesignateAdminDialog } from "../organization-dialogs";
import { EnrolDialog, NewProgramDialog } from "../program-dialogs";
import { CARRIER_TYPES, ProgramsTab } from "../programs-tab";

type Opened = {
  context: string;
  title: string;
  description?: string;
  node: React.ReactNode;
};

export const metadata: Metadata = {
  title: "Organisation · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

const CONTRACT_STATUS: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" | "danger" }
> = {
  active: { label: "En cours", tone: "success" },
  expiring: { label: "Fin proche", tone: "warning" },
  upcoming: { label: "À venir", tone: "neutral" },
  ended: { label: "Terminé", tone: "danger" },
  cancelled: { label: "Annulé", tone: "neutral" },
};
const PERSON_STATUS = {
  active: { label: "Actif", tone: "success" },
  invited: { label: "Invitation envoyée", tone: "warning" },
  suspended: { label: "Suspendu", tone: "danger" },
  revoked: { label: "Retiré", tone: "neutral" },
} as const;

const TABS = [
  ["", "Aperçu"],
  ["equipe", "Équipe affectée"],
  ["contrat", "Contrats"],
  ["programmes", "Programmes"],
] as const;

/** Nombre maximal de pages lues pour proposer les coopératives d'un programme. */
const MAX_ORG_PAGES = 10;

/**
 * Fiche d'une organisation dans la console (lot 23E, maquette « Console · Fiche organisation ») :
 * PEST AI y voit et règle tout ce qui la concerne : coordonnées, contrat, équipe affectée
 * (agents terrain et agronomes), gérant ou administrateur à désigner.
 */
export default async function OrganizationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ onglet?: string; formulaire?: string }>;
}) {
  // Lot 35 : un formulaire de la console s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const onglet = (await searchParams).onglet ?? "";
  const tab = TABS.some(([v]) => v === onglet) ? onglet : "";
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [
    orgResult,
    contractsResult,
    agentsResult,
    agronomistsResult,
    programsResult,
  ] = await Promise.all([
    api.GET("/api/v1/platform/organizations/{id}/", {
      params: { path: { id } },
    }),
    api.GET("/api/v1/platform/organizations/{id}/contracts/", {
      params: { path: { id } },
    }),
    api.GET("/api/v1/platform/agents/", {
      params: { query: { organization: id } },
    }),
    api.GET("/api/v1/platform/agronomists/", {
      params: { query: { organization: id } },
    }),
    api.GET("/api/v1/platform/programs/", {
      params: { query: { organization: id } },
    }),
  ]);
  const org = orgResult.data;
  if (!org) {
    if (orgResult.response.status === 404) notFound();
    redirect("/admin/organisations");
  }
  const contracts = [...(contractsResult.data ?? [])].sort((a, b) =>
    b.start_date.localeCompare(a.start_date),
  );
  const current =
    contracts.find((c) => c.status === "active" || c.status === "expiring") ??
    null;
  const team = [
    ...(agentsResult.data?.results ?? []).map((a) => ({
      kind: "agent" as const,
      ...a,
    })),
    ...(agronomistsResult.data?.results ?? []).map((a) => ({
      kind: "agronomist" as const,
      ...a,
    })),
  ].filter((p) => p.status !== "revoked");
  const agents = team.filter(
    (p) => p.kind === "agent" && p.status !== "suspended",
  ).length;
  const pestAi = org.organization_type === "pest_ai";
  const typeLabel =
    ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;
  const status = org.is_archived
    ? { label: "Archivée", tone: "neutral" as const }
    : (ORGANIZATION_STATUS[org.status ?? "pending"] ?? {
        label: String(org.status),
        tone: "neutral" as const,
      });
  const option = [
    {
      id: org.id,
      name: org.short_name ? `${org.name} (${org.short_name})` : org.name,
    },
  ];
  const open = !org.is_archived && org.status !== "closed";
  const carrier = CARRIER_TYPES.includes(org.organization_type);
  const programs = programsResult.data ?? [];
  // Lot 28A : coopératives et unions actives, proposées à l'inscription d'un programme.
  const cooperatives: { id: string; name: string }[] = [];
  if (tab === "programmes" && carrier) {
    for (let page = 1; page <= MAX_ORG_PAGES; page++) {
      const { data } = await api.GET("/api/v1/platform/organizations/", {
        params: { query: { page } },
      });
      if (!data) break;
      for (const o of data.results)
        if (
          !o.is_archived &&
          o.status === "active" &&
          (o.organization_type === "cooperative" ||
            o.organization_type === "union")
        )
          cooperatives.push({
            id: o.id,
            name: o.short_name ? `${o.name} (${o.short_name})` : o.name,
          });
      if (!data.next) break;
    }
  }

  const back = {
    back: `/admin/organisations/${org.id}${tab ? `?onglet=${tab}` : ""}`,
  };
  const here = `/admin/organisations/${org.id}?${tab ? `onglet=${tab}&` : ""}`;
  const enrolling = programs.find((p) => `inscrire-${p.id}` === formulaire);
  const opened: Opened | null = !open
    ? null
    : formulaire === "administrateur"
      ? {
          context: org.name,
          title: "Ajouter un administrateur",
          description:
            "Cherchez d'abord une personne déjà inscrite ; sinon, créez son compte.",
          node: (
            <DesignateAdminDialog
              organizationId={org.id}
              organization={org.name}
              page={back}
            />
          ),
        }
      : formulaire === "agent" && !pestAi
        ? {
            context: org.name,
            title: "Nouvel agent terrain",
            description: "Créé par PEST AI et affecté à une coopérative.",
            node: <NewAgentDialog organizations={option} page={back} />,
          }
        : formulaire === "agronome"
          ? {
              context: org.name,
              title: "Nouvel agronome",
              description:
                "Affecté à PEST AI pour valider les diagnostics, ou à une coopérative pour en suivre le terrain.",
              node: (
                <NewAgentDialog
                  organizations={option}
                  kind="agronomist"
                  page={back}
                />
              ),
            }
          : formulaire === "programme" && carrier
            ? {
                context: org.name,
                title: "Nouveau programme",
                description:
                  "Programme porté par cette organisation ; les coopératives s'y inscrivent ensuite.",
                node: (
                  <NewProgramDialog
                    organizationId={org.id}
                    organization={org.name}
                    page={back}
                  />
                ),
              }
            : enrolling && carrier
              ? {
                  context: enrolling.name,
                  title: "Inscrire une coopérative",
                  description: `Programme ${enrolling.name}`,
                  node: (
                    <EnrolDialog
                      organizationId={org.id}
                      programId={enrolling.id}
                      program={enrolling.name}
                      cooperatives={cooperatives.filter(
                        (c) =>
                          !enrolling.participants.some(
                            (x) => x.organization === c.id,
                          ),
                      )}
                      page={back}
                    />
                  ),
                }
              : null;

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/organisations"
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
      breadcrumbs={["Console d'administration", "Organisations", org.name]}
      spaceLabel="Console Admin"
      search={null}
    >
      {opened ? (
        <>
          <PageHeader
            context={opened.context}
            title={opened.title}
            description={opened.description}
          />
          {opened.node}
        </>
      ) : (
        <>
          <PageHeader
            back={{ href: "/admin/organisations", label: "Organisations" }}
            context={`${typeLabel}, ${status.label.toLowerCase()}`}
            title={org.name}
            description={
              current
                ? `Contrat ${current.offer_name} ${CONTRACT_STATUS[current.status]?.label.toLowerCase() ?? ""}${current.end_date ? ` jusqu'au ${formatDate(current.end_date)}` : ""}.`
                : pestAi
                  ? "Organisation PEST AI : revue des diagnostics."
                  : "Pas de contrat en cours."
            }
            actions={
              open ? (
                <>
                  <DesignateAdminDialog
                    organizationId={org.id}
                    organization={org.name}
                    href={`${here}formulaire=administrateur`}
                  />
                  {!pestAi ? (
                    <NewAgentDialog
                      organizations={option}
                      href={`${here}formulaire=agent`}
                    />
                  ) : null}
                  <NewAgentDialog
                    organizations={option}
                    kind="agronomist"
                    href={`${here}formulaire=agronome`}
                  />
                </>
              ) : null
            }
          />

          <nav
            aria-label="Onglets de l'organisation"
            className="flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-canvas p-1 shadow-card"
          >
            {TABS.filter(([value]) => value !== "programmes" || !pestAi).map(
              ([value, label]) => (
                <Link
                  key={label}
                  href={`/admin/organisations/${org.id}${value ? `?onglet=${value}` : ""}`}
                  aria-current={tab === value ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-4 text-[13.5px] transition-colors",
                    tab === value
                      ? "bg-forest font-bold text-white"
                      : "font-medium hover:bg-surface",
                  )}
                >
                  {label}
                  {value === "equipe" ? (
                    <span className="tabular ml-2 font-mono text-[12px] opacity-70">
                      {team.length}
                    </span>
                  ) : null}
                  {value === "programmes" && programs.length ? (
                    <span className="tabular ml-2 font-mono text-[12px] opacity-70">
                      {programs.length}
                    </span>
                  ) : null}
                </Link>
              ),
            )}
          </nav>

          {tab === "" ? (
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    ["Contrat", current ? current.offer_name : "Aucun"],
                    ["Agents terrain", String(agents)],
                    [
                      "Agronomes",
                      String(
                        team.filter((p) => p.kind === "agronomist").length,
                      ),
                    ],
                    [
                      "Référent",
                      org.lead
                        ? `${org.lead.first_name} ${org.lead.last_name}`
                        : "À désigner",
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-[20px] bg-canvas p-4 shadow-card"
                    >
                      <p className="text-[12.5px] text-muted">{label}</p>
                      <p className="mt-0.5 truncate text-[16px] font-semibold">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                <TeamGrid team={team} preview />
              </div>
              <div className="space-y-4">
                {current ? <ContractCard contract={current} /> : null}
                <Card className="p-5">
                  <h2 className="text-[17px]">Coordonnées</h2>
                  <ul className="mt-3 space-y-2.5 text-[14px]">
                    {[
                      [MapPin, org.address || "Adresse non renseignée"],
                      [
                        Phone,
                        org.phone_number
                          ? formatPhone(org.phone_number)
                          : "Téléphone non renseigné",
                      ],
                      [Mail, org.email || "E-mail non renseigné"],
                      [
                        UserRound,
                        org.short_name
                          ? `Nom court : ${org.short_name}`
                          : "Pas de nom court",
                      ],
                    ].map(([Icon, text]) => {
                      const I = Icon as React.ComponentType<{
                        className?: string;
                      }>;
                      return (
                        <li
                          key={text as string}
                          className="flex items-center gap-2.5"
                        >
                          <I className="size-4 shrink-0 text-muted" />
                          <span className="min-w-0 truncate">
                            {text as string}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-[12.5px] text-muted">
                    Créée le {formatDate(org.created_at)}
                  </p>
                </Card>
              </div>
            </div>
          ) : null}

          {tab === "equipe" ? (
            <div className="mt-4">
              <TeamGrid team={team} />
            </div>
          ) : null}

          {tab === "contrat" ? (
            <div className="mt-4 space-y-3">
              {contracts.length === 0 ? (
                <Card className="px-6 py-12 text-center text-[14px] text-muted">
                  Aucun contrat pour cette organisation.
                </Card>
              ) : (
                contracts.map((c) => (
                  <ContractCard key={c.id} contract={c} wide />
                ))
              )}
              <Link
                href="/admin/contrats"
                className="inline-flex text-[13.5px] font-semibold text-brand-700 hover:underline"
              >
                Créer ou modifier un contrat dans Offres et contrats
              </Link>
            </div>
          ) : null}
          {tab === "programmes" && !pestAi ? (
            <ProgramsTab
              organizationId={org.id}
              organization={org.name}
              carrier={carrier}
              open={open}
              programs={programs}
              cooperatives={cooperatives}
              base={`/admin/organisations/${org.id}?onglet=programmes&`}
            />
          ) : null}
        </>
      )}
    </AppShell>
  );
}

type Person = {
  kind: "agent" | "agronomist";
  id: string;
  status: string;
  employer?: string;
  organization: { name: string; short_name?: string | null };
  user: {
    first_name: string;
    last_name: string;
    phone_number: string;
    email?: string | null;
    account_activated: boolean;
  };
};

/** Équipe affectée : une carte par personne (maquette), gestion au bouton « Gérer ». */
function TeamGrid({
  team,
  preview = false,
}: {
  team: Person[];
  preview?: boolean;
}) {
  if (team.length === 0) {
    return (
      <div className="rounded-[26px] border-2 border-dashed border-line-strong px-6 py-10 text-center">
        <p className="font-display text-[17px] font-bold">
          Personne n&apos;est encore affecté
        </p>
        <p className="mt-1 text-[13.5px] text-muted">
          Affectez un agent terrain et un agronome avec les boutons de
          l&apos;en-tête.
        </p>
      </div>
    );
  }
  return (
    <ul
      className={cn(
        "grid grid-cols-1 gap-3",
        !preview && "md:grid-cols-2 xl:grid-cols-3",
      )}
      aria-label="Équipe affectée"
    >
      {team.map((p) => {
        const st =
          PERSON_STATUS[p.status as keyof typeof PERSON_STATUS] ??
          PERSON_STATUS.invited;
        const row: AgentRow = {
          id: p.id,
          email: p.user.email ?? undefined,
          firstName: p.user.first_name,
          lastName: p.user.last_name,
          phone: p.user.phone_number,
          status: p.status,
          organization: p.organization.short_name || p.organization.name,
          accountActivated: p.user.account_activated,
          employer: p.employer,
        };
        return (
          <li
            key={`${p.kind}-${p.id}`}
            className="flex items-center gap-3 rounded-[20px] bg-canvas p-4 shadow-card"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-[13px] font-bold text-forest">
              {`${p.user.first_name.charAt(0)}${p.user.last_name.charAt(0)}`.toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-semibold text-muted">
                {p.kind === "agent" ? "Agent terrain" : "Agronome"}
                {p.employer ? `, employeur : ${employerLabel(p.employer)}` : ""}
              </span>
              <span className="block truncate font-display text-[16px] font-bold">
                {p.user.first_name} {p.user.last_name}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-2">
                <StatusPill tone={st.tone}>{st.label}</StatusPill>
                <span className="tabular text-[12px] text-muted">
                  {p.kind === "agronomist" && p.user.email
                    ? p.user.email
                    : formatPhone(p.user.phone_number)}
                </span>
              </span>
            </span>
            <ManageAgentDialog agent={row} kind={p.kind} />
          </li>
        );
      })}
    </ul>
  );
}

type ContractLike = {
  id: string;
  offer_name: string;
  status: string;
  start_date: string;
  end_date?: string | null;
  max_producers?: number | null;
  max_agents?: number | null;
  max_hectares?: string | null;
  services_detail: { code: string; label: string }[];
  has_document: boolean;
  duration_seasons?: number | null;
  campaigns_used?: number;
};

function ContractCard({
  contract,
  wide = false,
}: {
  contract: ContractLike;
  wide?: boolean;
}) {
  const st = CONTRACT_STATUS[contract.status] ?? {
    label: contract.status,
    tone: "neutral" as const,
  };
  return (
    <Card className={cn("p-5", wide && "sm:p-6")}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px]">Contrat {contract.offer_name}</h2>
        <StatusPill tone={st.tone}>{st.label}</StatusPill>
      </div>
      <dl
        className={cn(
          "mt-3 grid gap-2 text-[14px]",
          wide ? "sm:grid-cols-5" : "grid-cols-2",
        )}
      >
        {[
          [
            "Période",
            `${formatDate(contract.start_date)}${contract.end_date ? ` au ${formatDate(contract.end_date)}` : ""}`,
          ],
          // Lot 24H : le contrat couvre des campagnes.
          [
            "Campagnes couvertes",
            `${contract.campaigns_used ?? 0}${contract.duration_seasons ? ` sur ${contract.duration_seasons}` : " (sans limite)"}`,
          ],
          [
            "Producteurs",
            contract.max_producers
              ? `${contract.max_producers} au plus`
              : "Sans limite",
          ],
          [
            "Agents",
            contract.max_agents
              ? `${contract.max_agents} au plus`
              : "Sans limite",
          ],
          [
            "Surface",
            contract.max_hectares
              ? `${Number(contract.max_hectares)} ha au plus`
              : "Sans limite",
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[12.5px] text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {contract.services_detail.length ? (
        <ul
          className="mt-3 flex flex-wrap gap-1.5"
          aria-label="Services inclus"
        >
          {contract.services_detail.map((s) => (
            <li
              key={s.code}
              className="rounded-md bg-brand-50 px-2 py-1 text-[12px] font-semibold text-forest"
            >
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {contract.has_document ? (
        <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-muted">
          <FileText className="size-4" aria-hidden />
          Document signé joint (dans Offres et contrats)
        </p>
      ) : null}
    </Card>
  );
}
