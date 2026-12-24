import { Scale, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ITINERARY_STATUS } from "@/lib/itineraries";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { CultureFilter, cultureParam } from "../culture-filter";
import { KnowledgeShell } from "../shell";
import { DoseDecision } from "./dose-dialog";

export const metadata: Metadata = { title: "Doses d'amendement et de fumure" };

const fr = (v: string) =>
  Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 2 });

/**
 * Doses d'amendement et de fumure de fond (lot 16b) : ce qu'il faut apporter, par hectare,
 * quand le bilan de sol demande un chaulage, du gypse, du compost ou une fumure de fond.
 * Vides au départ : aucun chiffre inventé. Jamais de produit phytosanitaire.
 */
export default async function SoilDosesPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  // Lot 41 : « ?culture= » depuis une culture confiée.
  const culture = cultureParam((await searchParams).culture);
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const list = await api.GET("/api/v1/knowledge/soil-input-doses/");
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (list.data ?? [])
    .filter((r) => r.status !== "retired")
    .filter((r) => !culture || !r.crop || r.crop.code === culture);
  const byStep = new Map<string, typeof rows>();
  for (const r of rows)
    byStep.set(r.step_label, [...(byStep.get(r.step_label) ?? []), r]);

  return (
    <KnowledgeShell
      breadcrumbs={["Doses de sol"]}
      activeHref="/connaissances/doses-sol"
    >
      <PageHeader
        context="Référentiels"
        title="Doses d'amendement et de fumure"
        description="Quand le bilan de sol demande un chaulage, du gypse, du compost ou une fumure de fond, la dose vient d'ici. Le bilan la convertit pour la surface de chaque parcelle. En production, seules les doses validées sont montrées ; sinon, « dose à confirmer par l'agronome »."
        actions={
          canEdit(access, "soil", culture || null) ? (
            <Button asChild>
              <Link href="/connaissances/doses-sol/nouveau">
                <Plus aria-hidden />
                Nouvelle dose
              </Link>
            </Button>
          ) : null
        }
      />
      <CultureFilter
        culture={culture}
        name={rows.find((r) => r.crop?.code === culture)?.crop?.name_fr}
        href="/connaissances/doses-sol"
      />
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Scale className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucune dose pour l&apos;instant
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Saisissez d&apos;abord la fumure de fond du riz irrigué et de
            l&apos;oignon (fiches SAED), puis le chaulage et le compost, avec
            leur source.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {[...byStep.entries()].map(([step, items]) => (
            <section key={step}>
              <h2 className="mb-2 text-[15px] font-semibold">{step}</h2>
              <Card className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[14px]">
                  <thead className="border-b border-line text-[12.5px] text-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold">Pour</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Produit et dose
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Moment</th>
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
                          </td>
                          <td className="px-3 py-3">
                            <span className="font-semibold">{r.product}</span>
                            <span className="tabular block font-mono text-[13px]">
                              {r.dose_min === r.dose_max
                                ? fr(r.dose_min)
                                : `${fr(r.dose_min)} à ${fr(r.dose_max)}`}{" "}
                              {r.unit}
                            </span>
                            {r.instructions ? (
                              <span className="block text-[12.5px] text-muted">
                                {r.instructions}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                            {r.days_before_sowing === null
                              ? "Selon le bilan"
                              : r.days_before_sowing === 0
                                ? "Au semis"
                                : `${r.days_before_sowing} j avant le semis`}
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
                                  href={`/connaissances/doses-sol/${r.id}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-[13px] font-bold hover:bg-surface"
                                >
                                  <Pencil className="size-4" aria-hidden />
                                  Modifier
                                </Link>
                                ) : null}
                                {access.can_validate && r.status === "draft" ? (
                                  <DoseDecision
                                    id={r.id}
                                    decision="validate"
                                    label="Valider"
                                    confirm="Valider cette dose ? Elle sera montrée dans le bilan de sol des parcelles."
                                  />
                                ) : null}
                                {access.can_validate ? (
                                  <DoseDecision
                                    id={r.id}
                                    decision="retire"
                                    label="Retirer"
                                    confirm="Retirer cette dose ? Elle ne sera plus proposée."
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
