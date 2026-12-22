import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { CalendarButton, type CalendarOptions } from "./calendar-dialog";

const BASE = "/connaissances/calendriers";

/** Lot 34 : formulaire en page entière (création, ou modification si `id`). */
export async function CalendarFormPage({ id }: { id?: string }) {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "calendar")) redirect(BASE); // lot 42 : une tâche sur ce volet
  const api = await getApi();
  const [opts, one] = await Promise.all([
    api.GET("/api/v1/knowledge/itinerary-options/"),
    id
      ? api.GET("/api/v1/knowledge/calendars/{id}/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const o = opts.data;
  const options: CalendarOptions = {
    crops: o?.crops ?? [],
    zones: o?.zones ?? [],
    seasons: o?.seasons ?? [],
    sectors: o?.sectors ?? [],
  };
  const c = one?.data;
  if (id && !c) notFound();
  if (c && c.status === "retired") redirect(BASE);
  const value = c
    ? {
        id: c.id,
        crop: c.crop.code,
        zone: c.zone?.code ?? "",
        sector: c.sector,
        season_type: c.season_type,
        sowing_start_month: c.sowing_start_month,
        sowing_start_day: c.sowing_start_day,
        sowing_end_month: c.sowing_end_month,
        sowing_end_day: c.sowing_end_day,
        harvest_min_days: c.harvest_min_days,
        harvest_max_days: c.harvest_max_days,
        source: c.source,
        notes: c.notes,
        stages: c.stages,
      }
    : undefined;
  const [title, description] = value
    ? [
        "Modifier le calendrier",
        "Enregistrer repasse le calendrier en brouillon : il faudra le valider de nouveau.",
      ]
    : [
        "Nouveau calendrier cultural",
        "Fenêtre de semis, durée jusqu'à la récolte et stades. Il sera créé en brouillon, à valider par un agronome principal.",
      ];
  return (
    <KnowledgeShell
      breadcrumbs={["Calendriers culturaux", title]}
      activeHref={BASE}
    >
      <PageHeader
        context="Calendriers culturaux"
        title={title}
        description={description}
      />
      <CalendarButton page={{ back: BASE }} options={options} value={value} />
    </KnowledgeShell>
  );
}
