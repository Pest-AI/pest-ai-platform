import { ArrowUpRight, BookOpen, CalendarDays, Check, Gauge, Pencil, Sprout, Tag, Target, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type * as React from "react";

import { PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { KIND_LABELS, STATUS_LABELS, cropColor, dayLabel, diffDays, formatDays, isLate } from "@/lib/workplan";

import { cancelTask, toggleStep } from "@/lib/workplan-actions";

import { StatusPanel } from "./status-panel";

export async function TaskDetailContent({ base, id, created }: { base: string; id: string; created?: string }) {
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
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
  // Lot 31 : un principal ne modifie que les tâches des agronomes simples ; la console, toutes.
  const manage = Boolean(context?.team.find((t) => t.person.id === task.assignee.id)?.assignable);
  const mine = task.assignee.id === me?.id;
  // Lot 47 : la personne, son binôme ou un principal cochent les étapes.
  const steps = task.steps ?? [];
  const stepsDone = steps.filter((st) => st.done).length;
  const canTick = mine || task.companion?.id === me?.id || manage;
  const long = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;

  return (
    <>
      <PageHeader
        back={{ href: `${base}?jour=${task.start_on}`, label: "Programme" }}
        overline={[task.crop?.name_fr, KIND_LABELS[task.kind]].filter(Boolean).join(" · ")}
        title={task.title}
        description={`Du ${dayLabel(task.start_on, long)} au ${dayLabel(task.due_on, long)}`}
        actions={
          manage ? (
            <Button asChild variant="secondary">
              <Link href={`${base}/${task.id}/modifier`}>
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
                {task.crop?.name_fr ?? KIND_LABELS[task.kind]}
              </span>
              <span className={cn("inline-flex h-7 items-center rounded-full px-3 text-[12px] font-bold", late ? "bg-danger-bg text-danger" : task.status === "done" ? "bg-brand-50 text-forest" : "bg-subtle text-ink")}>
                {late ? "En retard" : STATUS_LABELS[task.status]}
              </span>
              {task.priority === "high" ? <span className="inline-flex h-7 items-center rounded-full bg-gold/25 px-3 text-[12px] font-bold text-[#8a5a00]">Priorité haute</span> : null}
            </div>
            {task.objective ? (
              <>
                <h2 className="mt-5 font-display text-[16px] font-bold">Pourquoi</h2>
                <p className="mt-2 text-[15px] leading-[24px] whitespace-pre-line text-ink">{task.objective}</p>
              </>
            ) : null}
            {steps.length ? (
              <>
                <div className="mt-6 flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-[16px] font-bold">Étapes</h2>
                  <span className="text-[13px] font-semibold text-muted">
                    {stepsDone} sur {steps.length} faites
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
                </div>
                <ol className="mt-3 space-y-2">
                  {steps.map((step, i) => (
                    <li key={i}>
                      <form action={toggleStep} className="contents">
                        <input type="hidden" name="id" value={task.id} />
                        <input type="hidden" name="base" value={base} />
                        <input type="hidden" name="index" value={i} />
                        <input type="hidden" name="done" value={step.done ? "0" : "1"} />
                        <button
                          type="submit"
                          disabled={!canTick || task.status === "done"}
                          aria-pressed={step.done}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-[14.5px] leading-[22px] transition-colors",
                            step.done ? "border-brand-200 bg-brand-50 text-muted" : "border-line bg-canvas text-ink",
                            canTick && task.status !== "done" ? "hover:border-brand-600" : "cursor-default",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2",
                              step.done ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong",
                            )}
                            aria-hidden
                          >
                            {step.done ? <Check className="size-3.5" strokeWidth={3} /> : null}
                          </span>
                          <span className={cn(step.done && "line-through decoration-1")}>
                            <span className="mr-1.5 font-semibold text-muted">{i + 1}.</span>
                            {step.text}
                          </span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ol>
              </>
            ) : null}
            {task.deliverable ? (
              <div className="mt-6 rounded-xl bg-gold/15 px-4 py-3.5">
                <p className="flex items-center gap-2 text-[13px] font-bold text-[#8a5a00]">
                  <Target className="size-4" aria-hidden />
                  Résultat attendu
                </p>
                <p className="mt-1 text-[15px] leading-[23px] text-ink">{task.deliverable}</p>
              </div>
            ) : null}
            {task.description || !(task.objective || steps.length) ? (
              <>
                <h2 className="mt-6 font-display text-[16px] font-bold">{task.objective || steps.length ? "Autres consignes" : "Consignes"}</h2>
                <p className="mt-2 text-[15px] leading-[24px] whitespace-pre-line text-ink">{task.description || "Pas de consigne particulière."}</p>
              </>
            ) : null}
            {task.sources ? (
              <div className="mt-6 flex gap-2.5 border-t border-line pt-4 text-[13.5px] leading-[21px] text-muted">
                <BookOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  <span className="font-semibold text-ink">Sources : </span>
                  {task.sources}
                </p>
              </div>
            ) : null}
            {task.link ? (
              <Button asChild variant="gold" className="mt-5">
                <Link href={task.link}>
                  Travailler ici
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
              <StatusPanel task={task} mine={mine} base={base} />
            </div>
          </Card>
          <Card className="rounded-2xl p-5">
            <dl className="space-y-3 text-[14px]">
              <Row icon={UserRound} label="Confiée à">{task.assignee.first_name} {task.assignee.last_name}</Row>
              {task.companion ? (
                <Row icon={UsersRound} label="En binôme avec">
                  {task.companion.first_name} {task.companion.last_name}
                </Row>
              ) : null}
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
            {task.plan_code ? (
              <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
                {task.plan_code === "lancement-2027" ? "Programme de lancement 2027." : "Plan de démarrage 2027."}
              </p>
            ) : null}
          </Card>
          {manage && task.status !== "done" ? (
            <form action={cancelTask}>
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="base" value={base} />
              <Button type="submit" variant="ghost" className="w-full text-danger hover:bg-danger-bg">
                Annuler la tâche
              </Button>
            </form>
          ) : null}
        </aside>
      </div>
    </>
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
