import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ProgrammeContent } from "@/components/workplan/programme-view";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Mon programme · Agronome" };

/** Lot 30 : programme de l'agronome (espace agronome). La console a la même vue (lot 31). */
export default async function ProgrammePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Mon programme"]}
      search={null}
    >
      <ProgrammeContent base="/agronome/programme" sp={await searchParams} noAccess="/agronome" />
    </AppShell>
  );
}
