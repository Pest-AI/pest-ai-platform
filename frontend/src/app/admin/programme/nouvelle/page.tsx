import type { Metadata } from "next";

import { NewTaskContent } from "@/components/workplan/task-pages";

import { ConsoleShell } from "../console-shell";

export const metadata: Metadata = { title: "Confier une tâche · Console d'administration" };

export default function ConsoleNewTaskPage() {
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Confier une tâche"]}>
      <NewTaskContent base="/admin/programme" />
    </ConsoleShell>
  );
}
