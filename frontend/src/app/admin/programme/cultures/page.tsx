import type { Metadata } from "next";

import { CropsContent, CONSOLE_BASES } from "@/components/workplan/crops-view";

import { ConsoleShell } from "../console-shell";

export const metadata: Metadata = {
  title: "Cultures confiées · Console d'administration",
};

/** Lot 41 : la console confie les cultures à l'équipe agronomique. */
export default async function Page() {
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Cultures confiées"]}>
      <CropsContent bases={CONSOLE_BASES} noAccess="/admin" />
    </ConsoleShell>
  );
}
