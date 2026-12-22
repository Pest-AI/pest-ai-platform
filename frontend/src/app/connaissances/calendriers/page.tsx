import { CalendarRange, Pencil, Plus } from "lucide-react";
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
import { CalendarDecision } from "./calendar-dialog";

export const metadata: Metadata = { title: "Calendriers culturaux" };

/**
 * Calendriers culturaux : fenêtre de semis, durée jusqu'à la récolte et stades, par culture,
 * saison et secteur. Servent au stade attendu de chaque cycle et aux retards notifiés.
 */
export default async function CalendarsPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  // Lot 41 : « ?culture= » depuis une culture confiée.
  const culture = cultureParam((await searchParams).culture);
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const list = await api.GET("/api/v1/knowledge/calendars/");
  // Lot 31 : un élément retiré disparaît des listes (il reste en base pour l'historique).
  const rows = (list.data ?? [])
    .filter((r) => r.status !== "retired")
    .filter((r) => !culture || r.crop.code === culture);
  const byCrop = new Map<string, typeof rows>();
  for (const r of rows)
    byCrop.set(r.crop.name_fr, [...(byCrop.get(r.crop.name_fr) ?? []), r]);

  return (
    <KnowledgeShell
      breadcrumbs={["Calendriers culturaux"]}
      activeHref="/connaissances/calendriers"
    >
      <PageHeader
        context="Référentiels"
        title="Calendriers culturaux"
        description="Quand semer et quand récolter, par culture, saison et secteur. Chaque cycle y trouve son stade attendu ; les semis et récoltes en retard sont signalés à la coopérative et à son agronome."
        actions={
          canEdit(access, "calendar", culture || null) ? (
            <Button asChild>
              <Link href="/connaissances/calendriers/nouveau">
                <Plus aria-hidden />
                Nouveau calendrier
              </Link>
            </Button>
          ) : null
        }
      />
      <CultureFilter
        culture={culture}
        name={rows.find((r) => r.crop?.code === culture)?.crop?.name_fr}
        href="/connaissances/calendriers"
      />
      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
            <CalendarRange className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-[17px] font-bold">
            Aucun calendrier pour l&apos;instant
          </p>
          <p className="mt-1 max-w-md text-[14px] text-muted">
            Commencez par le riz d&apos;hivernage et de contre-saison chaude,
            l&apos;oignon et la tomate de contre-saison froide, secteur par
            secteur. Sans calendrier validé, aucun retard n&apos;est calculé.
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
                        Saison et secteur
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Semis</th>
                      <th className="px-3 py-2.5 font-semibold">Récolte</th>
                      <th className="px-3 py-2.5 font-semibold">Stades</th>
                      <th className="px-3 py-2.5 font-semibold">État</th>
                      <th className="px-5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((c) => {
                      const st = ITINERARY_STATUS[c.status] ?? {
                        label: c.status,
                        tone: "neutral" as const,
                      };
                      return (
                        <tr
                          key={c.id}
                          className="border-b border-line align-top last:border-0"
                        >
                          <td className="px-5 py-3">
                            <span className="font-semibold">
                              {c.season_label}
                            </span>
                            <span className="block text-[13px] text-muted">
                              {c.sector
                                ? c.sector_label
                                : (c.zone?.name ?? "Toutes les zones")}
                              {c.source ? ` · ${c.source}` : ""}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {c.window_label}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {c.harvest_min_days} à {c.harvest_max_days} j après
                            semis
                          </td>
                          <td className="px-3 py-3 text-[13px] text-muted">
                            {c.stages.length
                              ? c.stages
                                  .map(
                                    (s) =>
                                      `${s.name} (j${s.start_day}–${s.end_day})`,
                                  )
                                  .join(", ")
                              : "—"}
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill tone={st.tone}>{st.label}</StatusPill>
                          </td>
                          <td className="px-5 py-3">
                            {(canEdit(access, "calendar", c.crop.code) || access.can_validate) &&
                            c.status !== "retired" ? (
                              <div className="flex flex-wrap justify-end gap-2">
                                {canEdit(access, "calendar", c.crop.code) ? (
                                <Link
                                  href={`/connaissances/calendriers/${c.id}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-[13px] font-bold hover:bg-surface"
                                >
                                  <Pencil className="size-4" aria-hidden />
                                  Modifier
                                </Link>
                                ) : null}
                                {access.can_validate && c.status === "draft" ? (
                                  <CalendarDecision
                                    id={c.id}
                                    decision="validate"
                                    label="Valider"
                                    confirm="Valider ce calendrier ? Il servira au stade attendu et aux retards des cycles."
                                  />
                                ) : null}
                                {access.can_validate ? (
                                  <CalendarDecision
                                    id={c.id}
                                    decision="retire"
                                    label="Retirer"
                                    confirm="Retirer ce calendrier ? Il ne servira plus aux cycles."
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
