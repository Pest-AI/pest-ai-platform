import {Phone, Sprout, UsersRound, Venus } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Alert } from "@/components/ui/alert";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { ORGANIZATION_TYPE_LABELS, organizationInitials, primaryRoleLabel } from "@/lib/spaces";

import { CreateProducerDialog } from "./producer-dialogs";
import { ProducersClient } from "./producers-client";

export const metadata: Metadata = { title: "Producteurs" };

/**
 * Server Component for the producers registry.
 * Fetches session, permissions, and the full producer list once, computes KPI stats,
 * and delegates interactive filtering/viewing to <ProducersClient />.
 */


// Récupère toutes les pages de producteurs côté serveur (50 par page)
async function fetchAllProducers(api: Awaited<ReturnType<typeof getApi>>, header: { "X-Workspace": string }) {
  const all = [];
  let page = 1;
  let total = 0;
  let hasMore = true;

  while (hasMore && page <= 20) { // garde-fou : max 1 000 producteurs
    const res = await api.GET("/api/v1/producers/", {
      params: { header, query: { page } },
    });
    if (!res.data) break;

    all.push(...res.data.results);
    total = res.data.count ?? all.length;
    hasMore = Boolean(res.data.next);
    page += 1;
  }

  return { producers: all, total, complete: !hasMore };
}

export default async function ProducersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {

  const params = await searchParams;
  const workspace = await currentWorkspace();
  if (!workspace) redirect("/espaces");
  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const [{ data: me }, orgResult, contextResult] = await Promise.all([
    api.GET("/api/v1/me/"),
    api.GET("/api/v1/organization/", { params: { header } }),
    api.GET("/api/v1/workspace/", { headers: header }),
  ]);
  if (!me) redirect("/connexion?erreur=session");
  if (!orgResult.data) redirect("/espaces?erreur=acces");

  const org = orgResult.data;
  const roles = me.memberships.find((m) => m.workspace === workspace)?.roles ?? [];
  const permissions = new Set(contextResult.data?.permissions ?? []);
  const canView = permissions.has("producers.view");
  const canCreate = permissions.has("producers.create");

  // Requête unique pour tout le registre (évite les doublons lors du filtrage)
  const listResult = canView ? await api.GET("/api/v1/producers/", { params: { header } }) : null;
  // Numéro d'adhérent suggéré uniquement si la création est autorisée
  const proposedNumber = canCreate
    ? (await api.GET("/api/v1/producers/membership-number/", { params: { header } })).data?.proposed
    : undefined;
    
  const { producers, total, complete } = canView
  ? await fetchAllProducers(api, header)
  : { producers: [], total: 0, complete: false };

  const reachable = producers.filter((p) => p.phone_number).length;
  const women = producers.filter((p) => p.sex === "female").length;
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const recent = producers.filter((p) => p.assignment && new Date(p.assignment.start_date) >= monthAgo).length;

  const typeLabel = ORGANIZATION_TYPE_LABELS[org.organization_type] ?? org.organization_type;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/producteurs"
      workspace={{ name: org.short_name || org.name, roleLabel: typeLabel, initials: organizationInitials(org.name) }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: primaryRoleLabel(roles) }}
      breadcrumbs={[org.short_name || org.name, "Producteurs"]}
    >
      <PageHeader
        context={`${org.name} · ${typeLabel}`}
        title="Producteurs"
        description="Les profils des producteurs et leurs rattachements à votre organisation."
        actions={canView && canCreate ? <CreateProducerDialog proposedNumber={proposedNumber} /> : undefined}
      />

      {/* Message affiché après le retrait d'un producteur */}
      {params.retire ? (
        <Alert tone="info" className="mt-5">
          Le producteur a été retiré du registre. Son historique est conservé.
        </Alert>
      ) : null}

      {!canView ? (
        <Alert tone="info" className="mt-6">
          Le registre des producteurs n&apos;est pas accessible avec votre rôle.
        </Alert>
      ) : (
        <>
          <StatRow>
            <Stat label="Producteurs enregistrés" icon={UsersRound} value={String(total)} hint="rattachés à votre organisation" />
            <Stat
              label="Femmes"
              icon={Venus}
              iconTone="gold"
              value={complete ? String(women) : "—"}
              valueTone="warning"
              hint={complete && total ? `${Math.round((women / total) * 100)} % de l'effectif` : undefined}
              hintTone="warning"
            />
            <Stat
              label="Joignables"
              icon={Phone}
              value={complete ? String(reachable) : "—"}
              valueTone="success"
              hint={complete ? "avec un téléphone" : undefined}
              hintTone="success"
            />
            <Stat label="Nouveaux" icon={Sprout} value={complete ? String(recent) : "—"} hint="30 derniers jours" />
          </StatRow>
          {/* Liste filtrée uniquement côté client */}
          <ProducersClient
            producers={producers}
            canCreate={canCreate}
            proposedNumber={proposedNumber}
          />
        </>
      )}
    </AppShell>
  );
}
