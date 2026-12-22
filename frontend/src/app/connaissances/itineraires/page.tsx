import { Plus, Route } from "lucide-react";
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

export const metadata: Metadata = { title: "Itinéraires techniques" };

/**
 * Itinéraires techniques tenus par l'équipe agronomique PEST AI : un par culture, zone et
 * saison. Un cycle suit l'itinéraire validé le plus précis ; l'agent coche les étapes.
 */
export default async function ItinerariesPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  // Lot 41 : « ?culture= » depuis une culture confiée.
  const culture = cultureParam((await searchParams).culture);
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const list = await api.GET("/api/v1/knowledge/itineraries/");
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (list.data ?? [])
    .filter((r) => r.status !== "retired")
    .filter((r) => !culture || r.crop.code === culture);
  const byCrop = new Map<string, typeof rows>();
  for (const r of rows)
    byCrop.set(r.crop.name_fr, [...(byCrop.get(r.crop.name_fr) ?? []), r]);

  return (
    <KnowledgeShell
      breadcrumbs={["Itinéraires techniques"]}
      activeHref="/connaissances/itineraires"
    >
      <PageHeader
        context="Référentiels"
        title="Itinéraires techniques"
        description="Les étapes d'une culture, datées depuis le semis ou le repiquage. Chaque cycle suit l'itinéraire validé de sa culture, de sa zone et de sa saison ; l'agent coche les étapes sur le terrain."
        actions={
          canEdit(access, "itinerary", culture || null) ? (
            <Button asChild>
              <Link href="/connaissances/itineraires/nouveau">
                <Plus aria-hidden />
                Nouvel itinéraire
              </Link>
            </Button>
          ) : null
        }
      />
      <CultureFilter
        culture={culture}
        name={rows.find((r) => r.crop?.code === culture)?.crop?.name_fr}
        href="/connaissances/itineraires"
      />
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <Route className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucun itinéraire pour l&apos;instant
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Commencez par le riz, la tomate et l&apos;oignon de la Vallée. Tant
            qu&apos;aucun itinéraire n&apos;est validé, les cycles n&apos;en
            affichent pas.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {[...byCrop.entries()].map(([crop, items]) => (
            <section key={crop}>
              <h2 className="mb-2 text-[15px] font-semibold">{crop}</h2>
              <Card className="overflow-hidden">
                <ul aria-label={`Itinéraires ${crop}`}>
                  {items.map((it) => {
                    const st = ITINERARY_STATUS[it.status] ?? {
                      label: it.status,
                      tone: "neutral" as const,
                    };
                    return (
                      <li
                        key={it.id}
                        className="border-b border-line last:border-0"
                      >
                        <Link
                          href={`/connaissances/itineraires/${it.id}`}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-surface"
                        >
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-semibold">
                                {it.name}
                              </span>
                              <span className="tabular font-mono text-[12.5px] text-muted">
                                v{it.version}
                              </span>
                              <StatusPill tone={st.tone}>{st.label}</StatusPill>
                              {it.draft_successor ? (
                                <StatusPill tone="warning">
                                  Nouvelle version en cours
                                </StatusPill>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block text-[13px] text-muted">
                              {it.zone?.name ?? "Toutes les zones"} ·{" "}
                              {it.season_label} · {it.steps_count} étape
                              {it.steps_count > 1 ? "s" : ""}
                              {it.source ? ` · ${it.source}` : ""}
                            </span>
                          </span>
                          <span className="text-[13px] text-muted">
                            {it.cycles_count} cycle
                            {it.cycles_count > 1 ? "s" : ""} suivi
                            {it.cycles_count > 1 ? "s" : ""}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </KnowledgeShell>
  );
}
