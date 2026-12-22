import type { Metadata } from "next";

import { AppShell } from "@/components/app-shell";
import { NewTaskContent } from "@/components/workplan/task-pages";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Confier une tâche · Programme" };

export default async function NewTaskPage() {
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Confier une tâche"]}
      search={null}
    >
      <NewTaskContent base="/agronome/programme" />
    </AppShell>
  );
}
