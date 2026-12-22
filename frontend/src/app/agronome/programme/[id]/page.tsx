import type { Metadata } from "next";

import { AppShell } from "@/components/app-shell";
import { TaskDetailContent } from "@/components/workplan/task-detail-view";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Tâche · Programme" };

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cree?: string }>;
}) {
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Tâche"]}
      search={null}
    >
      <TaskDetailContent base="/agronome/programme" id={(await params).id} created={(await searchParams).cree} />
    </AppShell>
  );
}
