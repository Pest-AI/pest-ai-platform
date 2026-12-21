import { Scale } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ITINERARY_STATUS } from "@/lib/itineraries";
import { getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { YieldButton, YieldDecision, type YieldOptions } from "./yield-dialog";

export const metadata: Metadata = { title: "Rendements de référence" };

const fr = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

/**
 * Rendements de référence : fourchette en t/ha par culture, saison, secteur et régime d'eau,
 * et pertes en cas de semis tardif ou de problème grave. Servent à la production attendue.
 */
export default async function ReferenceYieldsPage() {
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [list, opts] = await Promise.all([
    api.GET("/api/v1/knowledge/reference-yields/"),
    api.GET("/api/v1/knowledge/itinerary-options/"),
  ]);
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (list.data ?? []).filter((r) => r.status !== "retired");
  const o = opts.data;
  const options: YieldOptions = {
    crops: o?.crops ?? [],
    zones: o?.zones ?? [],
    seasons: o?.seasons ?? [],
    sectors: o?.sectors ?? [],
    water_regimes: o?.water_regimes ?? [],
  };
  const byCrop = new Map<string, typeof rows>();
  for (const r of rows)
    byCrop.set(r.crop.name_fr, [...(byCrop.get(r.crop.name_fr) ?? []), r]);

  return (
    <KnowledgeShell
      breadcrumbs={["Rendements de référence"]}
      activeHref="/connaissances/rendements"
    >
      <PageHeader
        context="Référentiels"
        title="Rendements de référence"
        description="Ce qu'une culture donne d'habitude, en tonnes par hectare, par saison, secteur et régime d'eau. Multiplié par la surface de chaque cycle, il donne la production attendue ; les récoltes saisies la corrigent ensuite."
        actions={access.can_manage ? <YieldButton options={options} /> : null}
      />
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Scale className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucun rendement de référence pour l&apos;instant
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Saisissez d&apos;abord le riz irrigué d&apos;hivernage et de
            contre-saison chaude, puis l&apos;oignon et la tomate, avec leur
            source. Sans rendement validé, aucune production n&apos;est estimée.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {[...byCrop.entries()].map(([crop, items]) => (
            <section key={crop}>
              <h2 className="mb-2 text-[15px] font-semibold">{crop}</h2>
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-[14px]">
                  <thead className="border-b border-line text-[12.5px] text-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold">
                        Saison, lieu et eau
                      </th>
                      <th className="px-3 py-2.5 font-semibold">t/ha</th>
                      <th className="px-3 py-2.5 font-semibold">Pertes</th>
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
                      const losses = [
                        r.late_sowing_loss_pct !== null
                          ? `semis tardif −${r.late_sowing_loss_pct} %`
                          : "",
                        r.severe_problem_loss_pct !== null
                          ? `problème grave −${r.severe_problem_loss_pct} %`
                          : "",
                      ].filter(Boolean);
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
                          </td>
                          <td className="tabular px-3 py-3 font-mono whitespace-nowrap">
                            {fr(r.low_t_ha)} · <b>{fr(r.typical_t_ha)}</b> ·{" "}
                            {fr(r.high_t_ha)}
                          </td>
                          <td className="px-3 py-3 text-[13px] text-muted">
                            {losses.length ? losses.join(", ") : "—"}
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill tone={st.tone}>{st.label}</StatusPill>
                          </td>
                          <td className="px-5 py-3">
                            {access.can_manage && r.status !== "retired" ? (
                              <div className="flex flex-wrap justify-end gap-2">
                                <YieldButton
                                  options={options}
                                  value={{
                                    id: r.id,
                                    crop: r.crop.code,
                                    zone: r.zone?.code ?? "",
                                    sector: r.sector,
                                    season_type: r.season_type,
                                    water_regime: r.water_regime,
                                    low_t_ha: r.low_t_ha,
                                    typical_t_ha: r.typical_t_ha,
                                    high_t_ha: r.high_t_ha,
                                    late_sowing_loss_pct:
                                      r.late_sowing_loss_pct,
                                    severe_problem_loss_pct:
                                      r.severe_problem_loss_pct,
                                    source: r.source,
                                    notes: r.notes,
                                  }}
                                />
                                {access.can_validate && r.status === "draft" ? (
                                  <YieldDecision
                                    id={r.id}
                                    decision="validate"
                                    label="Valider"
                                    confirm="Valider ce rendement ? Il servira à la production attendue des cycles."
                                  />
                                ) : null}
                                {access.can_validate ? (
                                  <YieldDecision
                                    id={r.id}
                                    decision="retire"
                                    label="Retirer"
                                    confirm="Retirer ce rendement ? Il ne servira plus aux cycles."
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
