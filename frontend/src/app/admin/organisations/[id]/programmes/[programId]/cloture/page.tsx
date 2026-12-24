import {
  AlertTriangle,
  CircleCheck,
  Download,
  OctagonAlert,
} from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { LEVELS, showValue, STATUS_TONES } from "@/lib/monitoring";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate } from "@/lib/spaces";

import { CloseForm } from "./close-form";

export const metadata: Metadata = {
  title: "Clôturer le programme · Console d'administration",
};

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Lot 43E : clôture d'un programme (console). Aperçu du rapport final, points bloquants et
 * signalés, confirmation explicite ; ensuite, le rapport final se télécharge.
 */
export default async function ClosurePage({
  params,
}: {
  params: Promise<{ id: string; programId: string }>;
}) {
  const { id, programId } = await params;
  if (!UUID.test(id) || !UUID.test(programId)) notFound();
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  const { data, response } = await api.GET(
    "/api/v1/platform/programs/{id}/closure/",
    { params: { path: { id: programId } } },
  );
  if (response.status === 403) redirect("/espaces?erreur=acces");
  if (!data) notFound();
  const closed = data.status === "closed";
  const framework = `/admin/organisations/${id}/programmes/${programId}`;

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
        "Clôture",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: framework, label: "Cadre de résultats" }}
        overline={closed ? "Programme clôturé" : "Clôturer le programme"}
        title={data.program_name}
        description={
          closed
            ? `Clôturé le ${data.closed_at ? formatDate(data.closed_at) : "—"} : tout reste consultable, plus rien ne se modifie.`
            : `Rapport final du ${formatDate(data.period_start)} au ${formatDate(data.period_end)}. La clôture est définitive.`
        }
        actions={
          closed && data.final_report_id ? (
            <Button asChild variant="gold">
              <a href={`/admin/rapports/${programId}/${data.final_report_id}`}>
                <Download aria-hidden /> Rapport final (PDF)
              </a>
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-x-auto p-0">
          <div className="px-5 pt-4 pb-2">
            <h2 className="text-[17px]">
              {closed ? "Rapport final" : "Aperçu du rapport final"}
            </h2>
            <p className="text-[13px] text-muted">
              Résultat final : total depuis le début pour une cible sur le
              total, sinon dernière valeur. Chiffres masqués sous 5 personnes.
            </p>
          </div>
          {data.lines.length ? (
            <table className="w-full min-w-[720px] text-left text-[14px]">
              <thead className="bg-surface text-[13px] text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Code</th>
                  <th className="px-3 py-2.5 font-semibold">Indicateur</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Départ
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Cible
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Résultat final
                  </th>
                  <th className="px-5 py-2.5 text-right font-semibold">
                    Bilan
                  </th>
                </tr>
              </thead>
              {LEVELS.map((level) => {
                const rows = data.lines.filter((l) => l.level === level.key);
                if (!rows.length) return null;
                return (
                  <tbody key={level.key} className="border-t border-line">
                    <tr>
                      <th
                        colSpan={6}
                        scope="colgroup"
                        className="px-5 pt-3 pb-1 text-[12.5px] font-bold text-forest"
                      >
                        {level.label}
                      </th>
                    </tr>
                    {rows.map((l) => (
                      <tr key={l.id} className="border-t border-line">
                        <td className="px-5 py-2.5 font-bold">{l.code}</td>
                        <td className="px-3 py-2.5">
                          {l.title}{" "}
                          <span className="text-muted">({l.unit})</span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted tabular-nums">
                          {showValue({ value: l.baseline, masked: false })}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {showValue({ value: l.target, masked: false })}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                          {showValue(l.cumulative ? l.to_date : l.period_value)}
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <Badge
                            tone={
                              l.status === "not_reached"
                                ? "warning"
                                : (STATUS_TONES[l.status] ?? "neutral")
                            }
                          >
                            {l.status_label}
                            {l.status === "not_reached" && l.progress != null
                              ? ` (${l.progress} %)`
                              : ""}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          ) : (
            <p className="px-5 pb-6 text-[14px] text-muted">
              {data.monitoring_started
                ? "Aucun indicateur dans le rapport final."
                : "Le suivi n'a jamais démarré : la clôture ne produit pas de rapport final."}
            </p>
          )}
        </Card>

        <aside className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:self-start">
          {closed ? (
            <Card className="p-5">
              <p className="flex items-center gap-2 font-bold text-success">
                <CircleCheck className="size-5" aria-hidden /> Programme clôturé
              </p>
              <p className="mt-2 text-[14px] text-muted">
                L&apos;organisation voit un bandeau de clôture et télécharge le
                rapport final depuis son espace.
              </p>
            </Card>
          ) : (
            <>
              {data.blockers.length ? (
                <Card className="p-5">
                  <p className="flex items-center gap-2 font-bold text-danger">
                    <OctagonAlert className="size-5" aria-hidden /> À régler
                    avant de clôturer
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px]">
                    {data.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[13px] text-muted">
                    L&apos;organisation valide ou rejette ces valeurs ; sinon,
                    PEST AI peut valider depuis le cadre de résultats.
                  </p>
                </Card>
              ) : null}
              {data.warnings.length ? (
                <Card className="p-5">
                  <p className="flex items-center gap-2 font-bold text-[#9a6b00]">
                    <AlertTriangle className="size-5" aria-hidden /> À savoir
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px]">
                    {data.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </Card>
              ) : null}
              <Card className="p-5">
                <h2 className="text-[16px]">Clôturer</h2>
                <p className="mt-1 mb-3 text-[13.5px] text-muted">
                  {data.final_draft_title
                    ? `Le rapport final préparé par l'organisation (« ${data.final_draft_title} ») sera figé avec ses commentaires.`
                    : "Un rapport final avec tous les indicateurs sera créé et figé."}
                </p>
                <CloseForm
                  organization={id}
                  program={programId}
                  blocked={data.blockers.length > 0}
                />
              </Card>
            </>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
