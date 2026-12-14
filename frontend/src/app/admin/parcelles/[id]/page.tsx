import { Building2, MapPin, Sprout } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AgroIdBadge } from "@/components/agroid-badge";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { outlinePath } from "@/lib/parcel-outline";
import { formatArea, parcelStatus } from "@/lib/parcels";
import { formatDate } from "@/lib/spaces";

export const metadata: Metadata = {
  title: "Fiche AgroID · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Fiche AgroID d'une parcelle du réseau (lot 24G), ouverte d'un clic sur la Carte de la console :
 * identité AgroID, contour, commune, organisations qui la suivent, cycles de culture. Lecture
 * seule, sans donnée nominative (le détail exploitant reste dans l'espace de l'organisation).
 */
export default async function NetworkParcelPage({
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
  const { data: p, response } = await api.GET(
    "/api/v1/platform/parcels/{id}/",
    { params: { path: { id } } },
  );
  if (!p) {
    if (response.status === 404) notFound();
    throw new Error("Fiche indisponible");
  }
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
            Fiche en lecture seule. Le détail de l’exploitant, les visites et
            les diagnostics se consultent dans l’espace de l’organisation.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
