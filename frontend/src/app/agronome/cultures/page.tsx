import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { CropsContent, AGRONOMY_BASES } from "@/components/workplan/crops-view";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Mes cultures · Agronome" };

/** Lot 41 : cultures confiées (espace agronome). */
export default async function Page() {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/cultures"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Mes cultures"]}
      search={null}
    >
      <CropsContent bases={AGRONOMY_BASES} noAccess="/agronome" />
    </AppShell>
  );
}
