import { ArrowUpRight, CalendarDays, Gauge, Pencil, Sprout, Tag, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type * as React from "react";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";
import { KIND_LABELS, STATUS_LABELS, cropColor, dayLabel, diffDays, formatDays, isLate } from "@/lib/workplan";

import { cancelTask } from "../actions";
import { StatusPanel } from "./status-panel";

export const metadata: Metadata = { title: "Tâche · Programme" };

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cree?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const created = (await searchParams).cree;
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [{ data: task }, { data: context }, { data: me }] = await Promise.all([
    api.GET("/api/v1/agronomy/tasks/{id}/", { params: { path: { id } } }),
    api.GET("/api/v1/agronomy/tasks/context/"),
    api.GET("/api/v1/me/"),
  ]);
  if (!task) notFound();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());
  const late = isLate(task, today);
  const left = diffDays(task.due_on, today);
  const color = cropColor(task.crop?.code);
  const manage = context?.can_manage ?? false;
  const mine = task.assignee.id === me?.id;
  const long = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/programme"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Programme", task.crop?.name_fr ?? "Tâche"]}
      search={null}
    >
      <PageHeader
        back={{ href: `/agronome/programme?jour=${task.start_on}`, label: "Programme" }}
        overline={[task.crop?.name_fr, KIND_LABELS[task.kind]].filter(Boolean).join(" · ")}
        title={task.title}
        description={`Du ${dayLabel(task.start_on, long)} au ${dayLabel(task.due_on, long)}`}
        actions={
          manage ? (
            <Button asChild variant="secondary">
              <Link href={`/agronome/programme/${task.id}/modifier`}>
                <Pencil aria-hidden />
                Modifier
              </Link>
            </Button>
          ) : null
        }
      />
      {created ? (
        <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-[13.5px] font-semibold text-forest">
          Tâche confiée à {task.assignee.first_name} : elle est prévenue et la retrouve dans son calendrier.
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card className="rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold", color.soft)}>
                <span className={cn("size-2 rounded-full", color.dot)} aria-hidden />
                {task.crop?.name_fr ?? "Sans culture"}
              </span>
              <span className={cn("inline-flex h-7 items-center rounded-full px-3 text-[12px] font-bold", late ? "bg-danger-bg text-danger" : task.status === "done" ? "bg-brand-50 text-forest" : "bg-subtle text-ink")}>
                {late ? "En retard" : STATUS_LABELS[task.status]}
              </span>
              {task.priority === "high" ? <span className="inline-flex h-7 items-center rounded-full bg-gold/25 px-3 text-[12px] font-bold text-[#8a5a00]">Priorité haute</span> : null}
            </div>
            <h2 className="mt-5 font-display text-[16px] font-bold">Consignes</h2>
            <p className="mt-2 text-[15px] leading-[24px] whitespace-pre-line text-ink">{task.description || "Pas de consigne particulière."}</p>
            {task.link ? (
              <Button asChild variant="secondary" className="mt-5">
                <Link href={task.link}>
                  Ouvrir la page de travail
                  <ArrowUpRight aria-hidden />
                </Link>
              </Button>
            ) : null}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="rounded-2xl p-5">
            <p className="text-[12px] font-semibold text-muted">Échéance</p>
            <p className={cn("mt-1 font-display text-[22px] font-bold", late ? "text-danger" : "text-ink")}>
              {task.status === "done"
                ? "Terminée"
                : left > 1
                  ? `Dans ${left} jours`
                  : left === 1
                    ? "Demain"
                    : left === 0
                      ? "Aujourd'hui"
                      : `${-left} jour${left < -1 ? "s" : ""} de retard`}
            </p>
            <div className="mt-4">
              <StatusPanel task={task} mine={mine} />
            </div>
          </Card>
          <Card className="rounded-2xl p-5">
            <dl className="space-y-3 text-[14px]">
              <Row icon={UserRound} label="Confiée à">{task.assignee.first_name} {task.assignee.last_name}</Row>
              <Row icon={CalendarDays} label="Période">
                {dayLabel(task.start_on, { day: "numeric", month: "short" })} → {dayLabel(task.due_on, { day: "numeric", month: "short", year: "numeric" })}
              </Row>
              <Row icon={Gauge} label="Charge estimée">{formatDays(task.effort_days)}</Row>
              <Row icon={Tag} label="Type">{KIND_LABELS[task.kind]}</Row>
              {task.crop ? <Row icon={Sprout} label="Culture">{task.crop.name_fr}</Row> : null}
              {task.created_by ? (
                <Row icon={UserRound} label="Confiée par">
                  {task.created_by.first_name} {task.created_by.last_name}
                </Row>
              ) : null}
            </dl>
            {task.plan_code ? <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">Plan de démarrage 2027.</p> : null}
          </Card>
          {manage && task.status !== "done" ? (
            <form action={cancelTask}>
              <input type="hidden" name="id" value={task.id} />
              <Button type="submit" variant="ghost" className="w-full text-danger hover:bg-danger-bg">
                Annuler la tâche
              </Button>
            </form>
          ) : null}
        </aside>
      </div>
    </AppShell>
  );
}

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-[12px] text-muted">{label}</dt>
        <dd className="mt-0.5 font-medium">{children}</dd>
      </div>
    </div>
  );
}
