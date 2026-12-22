import type { Metadata } from "next";

import { ProgrammeContent } from "@/components/workplan/programme-view";

import { ConsoleShell } from "./console-shell";

export const metadata: Metadata = { title: "Programme de l'équipe · Console d'administration" };

/** Lot 31 : la console confie les tâches à toute l'équipe agronomique et tient le plan. */
export default async function ConsoleProgrammePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <ConsoleShell crumbs={["Programme de l'équipe"]}>
      <ProgrammeContent base="/admin/programme" sp={{ personne: "all", ...sp }} noAccess="/admin" />
    </ConsoleShell>
  );
}
