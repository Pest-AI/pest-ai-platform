import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { YieldButton, type YieldOptions } from "./yield-dialog";

const BASE = "/connaissances/rendements";

/** Lot 34 : formulaire en page entière (création, ou modification si `id`). */
export async function YieldFormPage({ id }: { id?: string }) {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "yield")) redirect(BASE); // lot 42 : une tâche sur ce volet
  const api = await getApi();
  const [opts, crops, one] = await Promise.all([
    api.GET("/api/v1/knowledge/itinerary-options/"),
    api.GET("/api/v1/crops/"),
    id
      ? api.GET("/api/v1/knowledge/reference-yields/{id}/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const o = opts.data;
  const options: YieldOptions = {
    crops: o?.crops ?? [],
    zones: o?.zones ?? [],
    seasons: o?.seasons ?? [],
    sectors: o?.sectors ?? [],
    water_regimes: o?.water_regimes ?? [],
    varieties: Object.fromEntries(
      (crops.data ?? []).map((c) => [c.code, c.varieties.map((v) => ({ code: v.id, label: v.name }))]),
    ),
  };
  const r = one?.data;
  if (id && !r) notFound();
  if (r && r.status === "retired") redirect(BASE);
  const value = r
    ? {
        id: r.id,
        crop: r.crop.code,
        variety: r.variety?.id ?? "",
        zone: r.zone?.code ?? "",
        sector: r.sector,
        season_type: r.season_type,
        water_regime: r.water_regime,
        low_t_ha: r.low_t_ha,
        typical_t_ha: r.typical_t_ha,
        high_t_ha: r.high_t_ha,
        late_sowing_loss_pct: r.late_sowing_loss_pct,
        severe_problem_loss_pct: r.severe_problem_loss_pct,
        source: r.source,
        notes: r.notes,
      }
    : undefined;
  const [title, description] = value
    ? [
        "Modifier le rendement",
        "Enregistrer repasse le rendement en brouillon : il faudra le valider de nouveau.",
      ]
    : [
        "Nouveau rendement de référence",
        "Fourchette en tonnes par hectare et pertes à appliquer. Il sera créé en brouillon, à valider par un agronome principal.",
      ];
  return (
    <KnowledgeShell
      breadcrumbs={["Rendements de référence", title]}
      activeHref={BASE}
    >
      <PageHeader
        context="Rendements de référence"
        title={title}
        description={description}
      />
      <YieldButton page={{ back: BASE }} options={options} value={value} />
    </KnowledgeShell>
  );
}
