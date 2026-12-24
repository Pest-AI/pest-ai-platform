import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../shell";
import { VarietyForm } from "../variety-form";

export const metadata: Metadata = { title: "Modifier la variété" };

const UUID = /^[0-9a-f-]{36}$/;

export default async function EditVarietyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "varieties")) redirect("/connaissances/varietes"); // lot 42
  const api = await getApi();
  const { data: v } = await api.GET("/api/v1/knowledge/varieties/{id}/", { params: { path: { id } } });
  if (!v) notFound();
  if (v.status === "retired") redirect(`/connaissances/varietes?culture=${v.crop.code}&etat=retired`);
  return (
    <KnowledgeShell breadcrumbs={["Variétés", v.name]} activeHref="/connaissances/varietes">
      <PageHeader context={`Variétés · ${v.crop.name_fr}`} title={`Modifier ${v.name}`} />
      <VarietyForm
        value={{
          id: v.id,
          crop: v.crop.code,
          name: v.name,
          code: v.code,
          cycle_days_min: v.cycle_days_min,
          cycle_days_max: v.cycle_days_max,
          traits: v.traits,
          source: v.source,
          source_url: v.source_url,
          status: v.status,
        }}
      />
    </KnowledgeShell>
  );
}
