import { Building2, MapPin, PencilLine, Route, Sprout } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { outlinePath } from "@/lib/parcel-outline";
import { formatArea, parcelStatus } from "@/lib/parcels";
import { formatDate } from "@/lib/spaces";

import { ChooseItinerary } from "../../../cycles/[id]/itinerary-card";
import { CommuneForm } from "../../../parcelles/commune-form";
import { RenameDialog } from "../../../parcelles/rename-dialog";
import { SiteDialog } from "../../../parcelles/site-dialog";

export const metadata: Metadata = {
  title: "Fiche AgroID · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Fiche AgroID d'une parcelle du réseau (lot 24G), ouverte d'un clic sur la Carte de la console :
 * identité AgroID, contour, commune, organisations qui la suivent, cycles de culture. Sans
 * donnée nominative (le détail exploitant reste dans l'espace de l'organisation).
 *
 * Lot 46, ADR-0011 : la console corrige la fiche dans l'espace de l'organisation qui l'a
 * enregistrée (nom, commune, sol et eau, culture, itinéraire).
 */
export default async function NetworkParcelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!UUID.test(id)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const { data: p, response } = await api.GET(
    "/api/v1/platform/parcels/{id}/",
    { params: { path: { id } } },
  );
  if (!p) {
    if (response.status === 404) notFound();
    throw new Error("Fiche indisponible");
  }
  // ADR-0011 : la correction passe par l'espace de l'organisation qui a enregistré la parcelle.
  const workspace = p.registering_organization ? `org:${p.registering_organization}` : null;
  const header = workspace ? { "X-Workspace": workspace } : null;
  const registering = p.organizations.find((o) => o.id === p.registering_organization);
  const [detailResult, refsResult, communesResult, plans] = header
    ? await Promise.all([
        api.GET("/api/v1/parcels/{id}/", { params: { header, path: { id } } }),
        api.GET("/api/v1/parcels/site-referentials/", { params: { header } }),
        api.GET("/api/v1/communes/"),
        Promise.all(
          p.cycles
            .filter((c) => c.status === "planned" || c.status === "in_progress")
            .slice(0, 4)
            .map(async (c) => ({
              id: c.id,
              plan: (
                await api.GET("/api/v1/crop-cycles/{id}/itinerary/", {
                  params: { header, path: { id: c.id } },
                })
              ).data,
            })),
        ),
      ])
    : [null, null, null, []];
  const detail = detailResult?.data ?? null;
  const editable = Boolean(workspace && detail && detail.access === "manage" && p.status !== "retired");
  const planOf = (cycleId: string) => plans.find((x) => x.id === cycleId)?.plan ?? null;
  const status = parcelStatus(p.status);
  const path = outlinePath(p.geometry, 220);
  const first = p.organizations[0];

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
        p.agroid ?? "Parcelle",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: "/admin/carte", label: "Carte" }}
        context={
          [p.commune, p.department].filter(Boolean).join(", ") ||
          "Commune non renseignée"
        }
        title={p.local_name || "Parcelle sans nom"}
        actions={
          first ? (
            <Button asChild variant="gold">
              <Link href={`/admin/organisations/${first.id}`}>
                <Building2 aria-hidden />
                {first.short_name || first.name}
              </Link>
            </Button>
          ) : null
        }
      />

      {query.culture === "1" ? (
        <Alert tone="info" className="mb-4">
          Culture enregistrée au nom de {registering?.short_name || registering?.name || "la coopérative"}.
        </Alert>
      ) : null}

      {editable && workspace && detail ? (
        <Card className="mb-4 p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-bold">
            <PencilLine className="size-4 text-leaf" aria-hidden />
            Corriger la fiche
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Au nom de {registering?.short_name || registering?.name || "la coopérative"}, qui a
            enregistré la parcelle. Chaque correction est enregistrée à votre nom dans
            l&apos;historique.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <RenameDialog parcelId={id} current={detail.local_name ?? ""} workspace={workspace} />
            <SiteDialog
              parcelId={id}
              refs={refsResult?.data?.fields ?? {}}
              current={
                detail.site_profile
                  ? (detail.site_profile as unknown as Record<string, string | null>)
                  : null
              }
              label="Sol, eau et accès"
              workspace={workspace}
            />
            <Button asChild size="sm">
              <Link href={`/admin/parcelles/${id}/culture`}>
                <Sprout aria-hidden />
                Enregistrer une culture
              </Link>
            </Button>
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-[13px] font-semibold">Commune</p>
            <CommuneForm
              parcelId={id}
              current={detail.commune?.code ?? ""}
              communes={(communesResult?.data ?? []).map((c) => ({
                code: c.code,
                name: c.name,
                department: c.department,
                sector_label: c.sector_label,
              }))}
              workspace={workspace}
            />
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="p-5">
          <AgroIdBadge code={p.agroid} />
          {path ? (
            <svg
              viewBox="0 0 220 220"
              className="mt-4 w-full rounded-2xl bg-[#16301f]"
              role="img"
              aria-label="Contour de la parcelle"
            >
              <path
                d={path}
                fill="rgb(58 148 66 / 0.35)"
                stroke="#9fd8a3"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <p className="mt-4 rounded-2xl bg-surface p-4 text-[13px] text-muted">
              Pas encore de contour.
            </p>
          )}
          <dl className="mt-4 space-y-2 text-[14px]">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Statut</dt>
              <dd>
                <StatusPill tone={status.tone}>{status.label}</StatusPill>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Surface</dt>
              <dd className="font-semibold">
                {p.area_m2 ? formatArea(p.area_m2) : "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Relevé</dt>
              <dd className="text-right font-semibold">
                {p.capture_method ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">AgroID attribué</dt>
              <dd className="font-semibold">
                {p.agroid_assigned_at ? formatDate(p.agroid_assigned_at) : "—"}
              </dd>
            </div>
            {p.centroid ? (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Position</dt>
                <dd className="tabular text-[13px]">
                  {p.centroid[1]!.toFixed(5)}, {p.centroid[0]!.toFixed(5)}
                </dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-[16px] font-bold">
              <Building2 className="size-4 text-leaf" aria-hidden />
              Organisations qui la suivent
            </h2>
            {p.organizations.length ? (
              <ul className="mt-3 divide-y divide-line">
                {p.organizations.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <Link
                      href={`/admin/organisations/${o.id}`}
                      className="font-semibold hover:text-forest hover:underline"
                    >
                      {o.name}
                    </Link>
                    <span className="text-[13px] text-muted">
                      {o.since ? `depuis le ${formatDate(o.since)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                Aucune organisation ne la suit en ce moment.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-[16px] font-bold">
              <Sprout className="size-4 text-leaf" aria-hidden />
              Cycles de culture
            </h2>
            {p.cycles.length ? (
              <ul className="mt-3 divide-y divide-line">
                {p.cycles.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14px]"
                  >
                    <span>
                      <span className="font-semibold">{c.crop}</span>
                      {c.campaign ? (
                        <span className="text-muted"> · {c.campaign}</span>
                      ) : null}
                    </span>
                    <span className="text-[13px] text-muted">
                      {c.status_label}
                      {c.sowing_date
                        ? `, semé le ${formatDate(c.sowing_date)}`
                        : ""}
                      {c.expected_harvest_date
                        ? `, récolte vers le ${formatDate(c.expected_harvest_date)}`
                        : ""}
                    </span>
                    {(() => {
                      const plan = planOf(c.id);
                      if (!plan) return null;
                      return (
                        <span className="flex w-full flex-wrap items-center gap-2 text-[13px] text-muted">
                          <Route className="size-3.5 text-leaf" aria-hidden />
                          {plan.itinerary
                            ? `${plan.itinerary.name} v${plan.itinerary.version}`
                            : "Pas d'itinéraire validé pour cette culture, cette zone et cette saison"}
                          {editable && workspace && plan.itinerary && !plan.fixed && plan.alternatives.length > 1 ? (
                            <ChooseItinerary
                              cycleId={c.id}
                              current={plan.itinerary.id}
                              choices={plan.alternatives.map((a) => ({
                                id: a.id,
                                label: `${a.name} v${a.version} · ${a.zone?.name ?? "toutes zones"} · ${a.season_label}`,
                              }))}
                              workspace={workspace}
                              parcelId={id}
                            />
                          ) : null}
                        </span>
                      );
                    })()}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                Aucun cycle de culture enregistré.
              </p>
            )}
          </Card>

          <p className="flex items-start gap-2 text-[13px] text-muted">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            Le détail de l’exploitant, les visites et les diagnostics se
            consultent dans l’espace de l’organisation.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
