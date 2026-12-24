import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { VARIETY_CROPS } from "@/lib/varieties";

import { KnowledgeShell } from "../../shell";
import { VarietyForm } from "../variety-form";

export const metadata: Metadata = { title: "Proposer une variété" };

export default async function NewVarietyPage({
  searchParams,
}: {
  searchParams: Promise<{ culture?: string }>;
}) {
  const sp = await searchParams;
  const access = await getKnowledgeAccess();
  if (!canEdit(access, "varieties")) redirect("/connaissances/varietes"); // lot 42
  const crop = VARIETY_CROPS.some(([c]) => c === sp.culture) ? sp.culture : "rice";
  return (
    <KnowledgeShell breadcrumbs={["Variétés", "Proposer"]} activeHref="/connaissances/varietes">
      <PageHeader
        context="Variétés"
        title="Proposer une variété"
        description="Trois étapes : la variété, son cycle et ses caractéristiques, puis la source de l'information."
      />
      <VarietyForm crop={crop} />
    </KnowledgeShell>
  );
}
