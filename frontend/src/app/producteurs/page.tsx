import {Eye, MapPin, Phone, Sprout, UsersRound, Venus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { currentWorkspace, getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { producerInitials } from "@/lib/producers";
import { ORGANIZATION_TYPE_LABELS, formatDate, organizationInitials, primaryRoleLabel } from "@/lib/spaces";

import { CreateProducerDialog, EmptyRegistry } from "./producer-dialogs";
import { ProducersClient } from "./producers-client";

export const metadata: Metadata = { title: "Producteurs" };

/**
 * Server Component for the producers registry.
 * Fetches session, permissions, and the full producer list once, computes KPI stats,
 * and delegates interactive filtering/viewing to <ProducersClient />.
 */

function pick<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

function pageNumber(value: string | undefined) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default async function ProducersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const page = pageNumber(params.page);
  const view = params.vue === "cartes" ? "cartes" : "tableau";
  const status = pick(params.statut, ["active", "inactive"] as const);
  const relationship = pick(params.relation, ["member", "beneficiary", "client"] as const);
  const sex = pick(params.sexe, ["female", "male"] as const);
  const filtered = Boolean(q || status || relationship || sex);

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
  const producers = listResult?.data?.results ?? [];
  const total = listResult?.data?.count ?? producers.length;
  const count = listResult?.data?.count ?? 0;

  // Les statistiques détaillées ne sont exactes que si toute la liste tient sur une page
  const complete = Boolean(listResult?.data) && !listResult?.data?.next;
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
