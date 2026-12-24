import type { Metadata } from "next";

import {
  AssignCropContent,
  CONSOLE_BASES,
} from "@/components/workplan/crops-view";

import { ConsoleShell } from "../../../console-shell";

export const metadata: Metadata = {
  title: "Confier une culture · Console d'administration",
};

/** Lot 41 : la console confie les cultures à l'équipe agronomique. */
export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Confier une culture"]}>
      <AssignCropContent
        bases={CONSOLE_BASES}
        code={code}
        noAccess="/admin/programme/cultures"
      />
    </ConsoleShell>
  );
}
