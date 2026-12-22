import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { ThresholdButton, type ThresholdOptions } from "./threshold-dialog";

const BASE = "/connaissances/seuils-sol";

/** Lot 34 : formulaire en page entière (création, ou modification si `id`). */
export async function ThresholdFormPage({ id }: { id?: string }) {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "soil")) redirect(BASE); // lot 42 : une tâche sur ce volet
  const api = await getApi();
  const [opts, one] = await Promise.all([
    api.GET("/api/v1/knowledge/itinerary-options/"),
    id
      ? api.GET("/api/v1/knowledge/soil-thresholds/{id}/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const o = opts.data;
  const options: ThresholdOptions = {
    parameters: (o?.soil_parameters ?? []).map((p) => ({
      code: p.code,
      label: p.label,
      unit: p.unit,
    })),
    crops: o?.crops ?? [],
    zones: o?.zones ?? [],
    sectors: o?.sectors ?? [],
  };
  const r = one?.data;
  if (id && !r) notFound();
  if (r && r.status === "retired") redirect(BASE);
  const value = r
    ? {
        id: r.id,
        parameter: r.parameter,
        crop: r.crop?.code ?? "",
        zone: r.zone?.code ?? "",
        sector: r.sector,
        alert_low: r.alert_low ?? "",
        ideal_min: r.ideal_min ?? "",
        ideal_max: r.ideal_max ?? "",
        alert_high: r.alert_high ?? "",
        source: r.source,
        notes: r.notes,
      }
    : undefined;
  const [title, description] = value
    ? [
        "Modifier le seuil",
        "Enregistrer repasse le seuil en brouillon : il faudra le valider de nouveau.",
      ]
    : [
        "Nouveau seuil de sol",
        "Zone idéale et alertes d'une mesure, pour toutes les cultures ou une culture. Il sera créé en brouillon.",
      ];
  return (
    <KnowledgeShell breadcrumbs={["Seuils de sol", title]} activeHref={BASE}>
      <PageHeader
        context="Seuils de sol"
        title={title}
        description={description}
      />
      <ThresholdButton page={{ back: BASE }} options={options} value={value} />
    </KnowledgeShell>
  );
}
