import { Gauge, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ITINERARY_STATUS } from "@/lib/itineraries";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { span } from "@/lib/soil-thresholds";

import { CultureFilter, cultureParam } from "../culture-filter";
import { KnowledgeShell } from "../shell";
import { ThresholdDecision } from "./threshold-dialog";

export const metadata: Metadata = { title: "Seuils de sol" };

/**
 * Seuils de sol (lot 16) : zone idéale et alertes de chaque mesure du sol, pour toutes les
 * cultures ou une culture, une zone, un secteur. Servent au bilan de sol avant semis.
 */
export default async function SoilThresholdsPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  // Lot 41 : « ?culture= » depuis une culture confiée.
  const culture = cultureParam((await searchParams).culture);
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const list = await api.GET("/api/v1/knowledge/soil-thresholds/");
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (list.data ?? [])
    .filter((r) => r.status !== "retired")
    .filter((r) => !culture || !r.crop || r.crop.code === culture);
  const byParam = new Map<string, typeof rows>();
  for (const r of rows)
    byParam.set(r.parameter, [...(byParam.get(r.parameter) ?? []), r]);
  const drafts = rows.filter((r) => r.status === "draft").length;

  return (
    <KnowledgeShell
      breadcrumbs={["Seuils de sol"]}
      activeHref="/connaissances/seuils-sol"
    >
      <PageHeader
        context="Référentiels"
        title="Seuils de sol"
        description="Zone idéale et alertes de chaque mesure du sol, pour toutes les cultures ou une culture précise. Le bilan de sol avant semis compare les mesures des agents à ces seuils : le plus précis l'emporte (culture, zone, secteur). En production, seuls les seuils validés servent."
        actions={
          canEdit(access, "soil", culture || null) ? (
            <Button asChild>
              <Link href="/connaissances/seuils-sol/nouveau">
                <Plus aria-hidden />
                Nouveau seuil
              </Link>
            </Button>
          ) : null
        }
      />
      <CultureFilter
        culture={culture}
        name={rows.find((r) => r.crop?.code === culture)?.crop?.name_fr}
        href="/connaissances/seuils-sol"
      />
      {drafts ? (
        <p className="mt-4 rounded-xl bg-warning-bg px-4 py-3 text-[13.5px] text-[#8a5a00]">
          {drafts} seuil{drafts > 1 ? "s" : ""} en brouillon. Les repères
          chargés au départ viennent du guide du détecteur 8 paramètres (valeurs
          indicatives d&apos;un capteur de terrain) : à corriger avec les fiches
          SAED et ISRA, puis à valider.
        </p>
      ) : null}
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Gauge className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucun seuil pour l&apos;instant
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Sans seuil validé, le bilan de sol affiche les mesures sans les
            interpréter.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {[...byParam.entries()].map(([param, items]) => (
            <section key={param}>
              <h2 className="mb-2 text-[15px] font-semibold">
                {items[0]!.parameter_label}
                {items[0]!.unit ? (
                  <span className="font-normal text-muted">
                    {" "}
                    · {items[0]!.unit}
                  </span>
                ) : null}
              </h2>
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[14px]">
                  <thead className="border-b border-line text-[12.5px] text-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold">Pour</th>
                      <th className="px-3 py-2.5 font-semibold">Idéal</th>
                      <th className="px-3 py-2.5 font-semibold">Alertes</th>
                      <th className="px-3 py-2.5 font-semibold">État</th>
                      <th className="px-5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((r) => {
                      const st = ITINERARY_STATUS[r.status] ?? {
                        label: r.status,
                        tone: "neutral" as const,
                      };
                      return (
                        <tr
                          key={r.id}
                          className="border-b border-line align-top last:border-0"
                        >
                          <td className="px-5 py-3">
                            <span className="font-semibold">
                              {r.scope_label}
                            </span>
                            <span className="block text-[13px] text-muted">
                              {r.source}
                            </span>
                            {r.notes ? (
                              <span className="block text-[12.5px] text-muted">
                                {r.notes}
                              </span>
                            ) : null}
                          </td>
                          <td className="tabular px-3 py-3 font-mono whitespace-nowrap">
                            {span(r.ideal_min, r.ideal_max)}
                          </td>
                          <td className="tabular px-3 py-3 text-[13px] whitespace-nowrap">
                            {r.alert_low !== null
                              ? `< ${Number(r.alert_low).toLocaleString("fr-FR")}`
                              : "—"}
                            {" · "}
                            {r.alert_high !== null
                              ? `> ${Number(r.alert_high).toLocaleString("fr-FR")}`
                              : "—"}
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill tone={st.tone}>{st.label}</StatusPill>
                          </td>
                          <td className="px-5 py-3">
                            {(canEdit(access, "soil", r.crop?.code ?? null) || access.can_validate) &&
                            r.status !== "retired" ? (
                              <div className="flex flex-wrap justify-end gap-2">
                                {canEdit(access, "soil", r.crop?.code ?? null) ? (
                                <Link
                                  href={`/connaissances/seuils-sol/${r.id}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-[13px] font-bold hover:bg-surface"
                                >
                                  <Pencil className="size-4" aria-hidden />
                                  Modifier
                                </Link>
                                ) : null}
                                {access.can_validate && r.status === "draft" ? (
                                  <ThresholdDecision
                                    id={r.id}
                                    decision="validate"
                                    label="Valider"
                                    confirm="Valider ce seuil ? Il servira au bilan de sol des parcelles."
                                  />
                                ) : null}
                                {access.can_validate ? (
                                  <ThresholdDecision
                                    id={r.id}
                                    decision="retire"
                                    label="Retirer"
                                    confirm="Retirer ce seuil ? Il ne servira plus au bilan de sol."
                                  />
                                ) : null}
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </section>
          ))}
        </div>
      )}
    </KnowledgeShell>
  );
}
