import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

import { TaskForm } from "../task-form";

export const metadata: Metadata = { title: "Confier une tâche · Programme" };

export default async function NewTaskPage() {
  const ctx = await loadOrgContext();
  const api = await getApi();
  const { data } = await api.GET("/api/v1/agronomy/tasks/context/");
  if (!data?.can_manage) redirect("/agronome/programme");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Confier une tâche"]}
      search={null}
    >
      <PageHeader
        back={{ href: "/agronome/programme", label: "Programme" }}
        title="Confier une tâche"
        description="La personne la retrouve dans son calendrier, avec des rappels au début, avant l'échéance et en cas de retard."
      />
      <TaskForm team={data.team.map((t) => t.person)} defaultStart={today < "2027-01-02" ? "2027-01-04" : today} />
    </AppShell>
  );
}
