import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { dayLabel } from "@/lib/workplan";

import { PlanBoard } from "./plan-board";

export const metadata: Metadata = { title: "Plan de démarrage 2027 · Programme" };

export default async function StartPlanPage() {
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [{ data: context }, { data: plan }] = await Promise.all([
    api.GET("/api/v1/agronomy/tasks/context/"),
    api.GET("/api/v1/agronomy/tasks/plan/"),
  ]);
  if (!context?.can_manage || !plan) redirect("/agronome/programme");
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", "Plan de démarrage"]}
      search={null}
    >
      <PageHeader
        back={{ href: "/agronome/programme", label: "Programme" }}
        overline="Saison 2027 · Vallée du fleuve Sénégal"
        title="Plan de démarrage"
        description={`Le référentiel des 5 cultures, à partir du ${dayLabel(plan.start_on, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. Cliquez une case pour la confier à l'autre personne : la charge se recalcule.`}
      />
      <PlanBoard plan={plan} team={context.team.map((t) => t.person)} />
    </AppShell>
  );
}
