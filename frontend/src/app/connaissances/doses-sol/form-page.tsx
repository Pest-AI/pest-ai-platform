import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../shell";
import { DoseButton, type DoseOptions } from "./dose-dialog";

const BASE = "/connaissances/doses-sol";

/** Lot 34 : formulaire en page entière (création, ou modification si `id`). */
export async function DoseFormPage({ id }: { id?: string }) {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "soil")) redirect(BASE); // lot 42 : une tâche sur ce volet
  const api = await getApi();
  const [opts, one] = await Promise.all([
    api.GET("/api/v1/knowledge/itinerary-options/"),
    id
      ? api.GET("/api/v1/knowledge/soil-input-doses/{id}/", {
          params: { path: { id } },
        })
      : null,
  ]);
  const o = opts.data;
  const options: DoseOptions = {
    steps: o?.soil_input_steps ?? [],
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
        step_code: r.step_code,
        crop: r.crop?.code ?? "",
        zone: r.zone?.code ?? "",
        sector: r.sector,
        product: r.product,
        dose_min: r.dose_min,
        dose_max: r.dose_max,
        unit: r.unit,
        days_before_sowing:
          r.days_before_sowing === null ? "" : String(r.days_before_sowing),
        instructions: r.instructions,
        source: r.source,
      }
    : undefined;
  const [title, description] = value
    ? [
        "Modifier la dose",
        "Enregistrer repasse la dose en brouillon : il faudra la valider de nouveau.",
      ]
    : [
        "Nouvelle dose",
        "Produit et dose par hectare pour une étape du bilan de sol. Créée en brouillon. Jamais de produit phytosanitaire.",
      ];
  return (
    <KnowledgeShell breadcrumbs={["Doses de sol", title]} activeHref={BASE}>
      <PageHeader
        context="Doses de sol"
        title={title}
        description={description}
      />
      <DoseButton page={{ back: BASE }} options={options} value={value} />
    </KnowledgeShell>
  );
}
