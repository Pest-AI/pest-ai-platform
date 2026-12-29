import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Alert } from "@/components/ui/alert";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";

import { CycleForm } from "../../../../cycles/nouveau/cycle-form";

export const metadata: Metadata = {
  title: "Enregistrer une culture · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Lot 46, ADR-0011 : la console enregistre une culture sur une parcelle, dans l'espace de
 * l'organisation qui l'a enregistrée (mêmes règles que pour la coopérative).
 */
export default async function ConsoleCulturePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const { data: sheet } = await api.GET("/api/v1/platform/parcels/{id}/", {
    params: { path: { id } },
  });
  if (!sheet) notFound();
  const workspace = sheet.registering_organization
    ? `org:${sheet.registering_organization}`
    : null;
  const registering = sheet.organizations.find(
    (o) => o.id === sheet.registering_organization,
  );
  const header = workspace ? { "X-Workspace": workspace } : null;
  const [cropsResult, campaignsResult, parcelResult] = header
    ? await Promise.all([
        api.GET("/api/v1/crops/"),
        api.GET("/api/v1/campaigns/", { params: { header } }),
        api.GET("/api/v1/parcels/{id}/", { params: { header, path: { id } } }),
      ])
    : [null, null, null];
  const p = parcelResult?.data ?? null;
  const campaigns = (campaignsResult?.data?.results ?? []).filter(
    (c) => c.status !== "closed",
  );
  const defaultCampaign =
    campaigns.find((c) => c.status === "active")?.id ?? "";

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/carte"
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
      breadcrumbs={[
        "Console d'administration",
        "Carte",
        sheet.agroid ?? "Parcelle",
        "Culture",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: `/admin/parcelles/${id}`, label: "Fiche AgroID" }}
        context={
          registering
            ? `Au nom de ${registering.short_name || registering.name}`
            : "Parcelle du réseau"
        }
        title="Enregistrer une culture"
        description="Une culture sur cette parcelle, pour une saison. L'exploitant principal est repris automatiquement ; l'itinéraire est proposé selon la commune et la saison."
      />
      {workspace && p && p.access === "manage" && p.status !== "retired" ? (
        <div className="mt-6">
          <CycleForm
            crops={(cropsResult?.data ?? []).map((c) => ({
              code: c.code,
              name_fr: c.name_fr,
              varieties: c.varieties,
            }))}
            campaigns={campaigns.map((c) => ({
              id: c.id,
              name: c.name,
              crops: c.crops,
            }))}
            defaultCampaign={defaultCampaign}
            initialParcel={{
              id: p.id,
              agroid: p.agroid,
              local_name: p.local_name,
              area_m2: p.current_area_m2,
              operator:
                (p.primary_operator as { name?: string } | null)?.name ?? null,
              units: p.units
                .filter((u) => u.status === "active")
                .map((u) => ({
                  id: u.id,
                  code: u.code,
                  name: u.name,
                  area_m2: u.area_m2,
                })),
            }}
            workspace={workspace}
          />
        </div>
      ) : (
        <Alert tone="info" className="mt-6">
          Cette parcelle ne peut pas recevoir de culture depuis la console : elle
          est retirée, ou aucune organisation active ne l&apos;a enregistrée.
        </Alert>
      )}
    </AppShell>
  );
}
