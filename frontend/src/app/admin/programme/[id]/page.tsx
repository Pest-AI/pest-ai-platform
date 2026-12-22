import type { Metadata } from "next";

import { TaskDetailContent } from "@/components/workplan/task-detail-view";

import { ConsoleShell } from "../console-shell";

export const metadata: Metadata = { title: "Tâche · Programme de l'équipe" };

export default async function ConsoleTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cree?: string }>;
}) {
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Tâche"]}>
      <TaskDetailContent base="/admin/programme" id={(await params).id} created={(await searchParams).cree} />
    </ConsoleShell>
  );
}
