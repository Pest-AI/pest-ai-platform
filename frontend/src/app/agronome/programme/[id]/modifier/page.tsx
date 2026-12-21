import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

import { TaskForm } from "../../task-form";

export const metadata: Metadata = { title: "Modifier la tâche · Programme" };

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [{ data: context }, { data: task }] = await Promise.all([
    api.GET("/api/v1/agronomy/tasks/context/"),
    api.GET("/api/v1/agronomy/tasks/{id}/", { params: { path: { id } } }),
  ]);
  if (!task) notFound();
  if (!context?.can_manage) redirect(`/agronome/programme/${id}`);
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Modifier"]}
      search={null}
    >
      <PageHeader back={{ href: `/agronome/programme/${id}`, label: "Retour à la tâche" }} title="Modifier la tâche" />
      <TaskForm task={task} team={context.team.map((t) => t.person)} defaultStart={task.start_on} />
    </AppShell>
  );
}
