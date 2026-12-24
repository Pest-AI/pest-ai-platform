import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import {
  AssignCropContent,
  AGRONOMY_BASES,
} from "@/components/workplan/crops-view";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Confier une culture · Agronome" };

/** Lot 41 : cultures confiées (espace agronome). */
export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  const { code } = await params;
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/cultures"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Confier une culture"]}
      search={null}
    >
      <AssignCropContent
        bases={AGRONOMY_BASES}
        code={code}
        noAccess="/agronome/cultures"
      />
    </AppShell>
  );
}
