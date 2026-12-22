import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { PlanBoard } from "@/components/workplan/plan-board";
import { getApi } from "@/lib/api/client";
import { dayLabel } from "@/lib/workplan";

import { ConsoleShell } from "../console-shell";

export const metadata: Metadata = { title: "Plan de démarrage 2027 · Console d'administration" };

/** Lot 31 : le plan de démarrage est attribué depuis la console. `?a=` : personne A proposée
 * (lien affiché quand un agronome vient d'être désigné principal). */
export default async function StartPlanPage({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const { a } = await searchParams;
  const api = await getApi();
  const [{ data: context }, { data: plan }] = await Promise.all([
    api.GET("/api/v1/agronomy/tasks/context/"),
    api.GET("/api/v1/agronomy/tasks/plan/"),
  ]);
  if (!context?.is_console || !plan) redirect("/admin/programme");
  return (
    <ConsoleShell crumbs={["Programme de l'équipe", "Plan de démarrage"]}>
      <PageHeader
        back={{ href: "/admin/programme", label: "Programme de l'équipe" }}
        overline="Saison 2027 · Vallée du fleuve Sénégal"
        title="Plan de démarrage"
        description={`Le référentiel des 5 cultures, à partir du ${dayLabel(plan.start_on, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. Cliquez une case pour la confier à l'autre personne : la charge se recalcule.`}
      />
      <PlanBoard plan={plan} team={context.team.map((t) => t.person)} preferA={a} />
    </ConsoleShell>
  );
}
