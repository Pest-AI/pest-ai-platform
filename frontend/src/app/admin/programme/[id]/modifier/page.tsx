import type { Metadata } from "next";

import { EditTaskContent } from "@/components/workplan/task-pages";

import { ConsoleShell } from "../../console-shell";

export const metadata: Metadata = { title: "Modifier la tâche · Console d'administration" };

export default async function ConsoleEditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Modifier"]}>
      <EditTaskContent base="/admin/programme" id={(await params).id} />
    </ConsoleShell>
  );
}
