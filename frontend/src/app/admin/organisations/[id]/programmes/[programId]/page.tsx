import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { itemKey, LEVELS, monitoringStatus } from "@/lib/monitoring";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate } from "@/lib/spaces";

import {
  FrameworkPicker,
  IndicatorForm,
  MonitoringActions,
  PendingValues,
} from "./framework-forms";

export const metadata: Metadata = {
  title: "Cadre de résultats · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Lot 43B : cadre de résultats d'un programme, côté console. PEST AI choisit les indicateurs,
 * fixe valeurs de départ, cibles et jalons, puis démarre le suivi.
 */
export default async function ProgramFrameworkPage({
  params,
}: {
  params: Promise<{ id: string; programId: string }>;
}) {
  const { id, programId } = await params;
  if (!UUID.test(id) || !UUID.test(programId)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  const [{ data, response }, { data: catalogue }, { data: crops }] =
    await Promise.all([
      api.GET("/api/v1/platform/programs/{id}/framework/", {
        params: { path: { id: programId } },
      }),
      api.GET("/api/v1/platform/indicators/"),
      api.GET("/api/v1/crops/"),
    ]);
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (!data) notFound();

  const closed = data.status === "closed";
  const started = Boolean(data.monitoring_started_at);
  const status = monitoringStatus(data);
  const back = `/admin/organisations/${id}?onglet=programmes`;
  const cropList = (crops ?? []).map((c) => ({
    code: c.code,
    name_fr: c.name_fr,
  }));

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
      breadcrumbs={[
        "Console d'administration",
        "Organisations",
        data.organization_name,
        "Cadre de résultats",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: back, label: data.organization_name }}
        overline="Cadre de résultats"
        title={data.program_name}
        description={
          data.end_date
            ? `Du ${formatDate(data.start_date)} au ${formatDate(data.end_date)}`
            : `Depuis le ${formatDate(data.start_date)}`
        }
        actions={<Badge tone={status.tone}>{status.label}</Badge>}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {!closed ? (
            <Card className="p-5 sm:p-6">
              <h2 className="text-[18px]">Indicateurs du programme</h2>
              <p className="mt-1 mb-4 text-[14px] text-muted">
                Choisis dans le catalogue PEST AI. L&apos;ONG ne voit que des
                chiffres agrégés ; une valeur qui porte sur moins de 5 personnes
                est masquée.
              </p>
              <FrameworkPicker
                organization={id}
                program={programId}
                catalogue={catalogue ?? []}
                crops={cropList}
                initial={data.indicators.map((r) =>
                  itemKey(r.indicator.code, r.crop),
                )}
              />
            </Card>
          ) : null}

          {data.indicators.length === 0 ? (
            <Card className="px-6 py-10 text-center text-[14px] text-muted">
              Aucun indicateur pour l&apos;instant.
            </Card>
          ) : (
            LEVELS.map((level) => {
              const rows = data.indicators.filter(
                (r) => r.indicator.level === level.key,
              );
              if (!rows.length) return null;
              return (
                <section key={level.key} className="space-y-3">
                  <h2 className="text-[17px]">{level.label}</h2>
                  {rows.map((row) => (
                    <IndicatorForm
                      key={row.id}
                      organization={id}
                      program={programId}
                      row={row}
                      started={started}
                      readOnly={closed}
                    />
                  ))}
                </section>
              );
            })
          )}
        </div>

        <aside className="min-w-0 xl:sticky xl:top-4 xl:self-start">
          <Card className="p-5">
            <h2 className="text-[17px]">
              {started ? "Suivi en cours" : "Démarrer le suivi"}
            </h2>
            <div className="mt-3">
              {closed ? (
                <p className="text-[14px] text-muted">
                  Programme clôturé : plus rien ne se modifie.{" "}
                  <Link
                    href={`/admin/organisations/${id}/programmes/${programId}/cloture`}
                    className="font-semibold text-forest hover:underline"
                  >
                    Rapport final
                  </Link>
                </p>
              ) : (
                <MonitoringActions
                  organization={id}
                  program={programId}
                  started={started}
                  missing={data.missing_for_start}
                  computedAt={data.indicators_computed_at ?? null}
                />
              )}
            </div>
            {!closed ? (
              <p className="mt-4 border-t border-line pt-3 text-[13px] text-muted">
                Fin du programme ?{" "}
                <Link
                  href={`/admin/organisations/${id}/programmes/${programId}/cloture`}
                  className="font-semibold text-forest hover:underline"
                >
                  Clôturer et produire le rapport final
                </Link>
              </p>
            ) : null}
          </Card>
          {data.pending_values.length ? (
            <Card className="mt-4 p-5">
              <h2 className="text-[17px]">
                Valeurs déclarées à valider ({data.pending_values.length})
              </h2>
              <div className="mt-3">
                <PendingValues
                  organization={id}
                  program={programId}
                  rows={data.pending_values}
                />
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </AppShell>
  );
}
