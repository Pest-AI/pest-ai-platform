import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader} from "@/components/app-shell";
import { Alert } from "@/components/ui/alert";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { teamRights } from "@/lib/roles";
import { ORGANIZATION_TYPE_LABELS, organizationInitials, primaryRoleLabel } from "@/lib/spaces";

import { TeamClient } from "./equipe-client";
import { InviteDialog } from "./invite-dialog";

export const metadata: Metadata = { title: "Équipe" };

const TABS = [
  ["", "Tous"],
  ["active", "Actifs"],
  ["invited", "Invités"],
  ["suspended", "Suspendus"],
  ["revoked", "Retirés"],
] as const;

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; q?: string }>;
}) {
  const params = await searchParams;
  const tab = TABS.some(([key]) => key === params.statut) ? (params.statut ?? "") : "";
  const q = (params.q ?? "").trim();
  const workspace = await currentWorkspace();
  if (!workspace) redirect("/espaces");

  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const [{ data: me }, orgResult, membershipsResult] = await Promise.all([
    api.GET("/api/v1/me/"),
    api.GET("/api/v1/organization/", { params: { header } }),
    api.GET("/api/v1/memberships/", { params: {header, query: {page: 1}}}),
  ]);
  if (!me) redirect("/connexion?erreur=session");
  if (!orgResult.data) redirect("/espaces?erreur=acces");
  const org = orgResult.data;
  const roles = me.memberships.find((m) => m.workspace === workspace)?.roles ?? [];
  const { isAdmin, canManage } = teamRights(roles);
  const typeLabel = ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;
  const forbidden = membershipsResult.response.status === 403;
  
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/equipe"
      workspace={{ name: org.short_name || org.name, roleLabel: typeLabel, initials: organizationInitials(org.name) }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: primaryRoleLabel(roles) }}
      breadcrumbs={[org.short_name || org.name, "Équipe"]}
    >
      <PageHeader
        context={`${org.name} · ${typeLabel}`}
        title="Équipe"
        description="Les membres de l'organisation, leurs rôles et leurs accès."
        actions={canManage ? <InviteDialog isAdmin={isAdmin} organization={org.name} /> : undefined}
      />

      {forbidden ? (
        <Alert tone="info" className="mt-6">
          La liste de l&apos;équipe est réservée aux administrateurs et aux gérants de l&apos;organisation.
        </Alert>
      ) :(
        <TeamClient
          workspace={workspace}
          currentUserId={me.id}
          organizationName={org.name}
          isAdmin={isAdmin}
          canManage={canManage}
          initialTab={tab}
          initialQuery={q}
          initialItems={membershipsResult.data?.results ?? []}
          initialTotal={membershipsResult.data?.count ?? membershipsResult.data?.results.length ?? 0}
          initialHasMore={Boolean(membershipsResult.data?.next)}
        />
      )};
   
    </AppShell>
  );
}
