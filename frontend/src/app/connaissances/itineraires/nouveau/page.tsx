import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../shell";
import { NewItineraryForm, type Options } from "../itinerary-editor";

export const metadata: Metadata = { title: "Nouvel itinéraire technique" };

/** Lot 34 : création d'un itinéraire en page entière ; les étapes s'ajoutent ensuite sur sa fiche. */
export default async function NewItineraryPage() {
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "itinerary")) redirect("/connaissances/itineraires"); // lot 42
  const api = await getApi();
  const { data } = await api.GET("/api/v1/knowledge/itinerary-options/");
  const options: Options = data ?? {
    crops: [],
    zones: [],
    seasons: [],
    kinds: [],
    anchors: [],
  };
  return (
    <KnowledgeShell
      breadcrumbs={["Itinéraires techniques", "Nouvel itinéraire"]}
      activeHref="/connaissances/itineraires"
    >
      <PageHeader
        context="Itinéraires techniques"
        title="Nouvel itinéraire technique"
        description="Créé en brouillon. Ajoutez ensuite les étapes sur sa fiche, puis un agronome principal le valide."
      />
      <NewItineraryForm options={options} />
    </KnowledgeShell>
  );
}
