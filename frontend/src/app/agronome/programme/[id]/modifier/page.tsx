import type { Metadata } from "next";

import { AppShell } from "@/components/app-shell";
import { EditTaskContent } from "@/components/workplan/task-pages";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Modifier la tâche · Programme" };

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Modifier"]}
      search={null}
    >
      <EditTaskContent base="/agronome/programme" id={(await params).id} />
    </AppShell>
  );
}
