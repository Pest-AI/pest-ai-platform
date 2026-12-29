import {
  CalendarClock,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  ListChecks,
  Plus,
  Sprout,
  Timer,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type * as React from "react";

import { PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import {
  CROP_COLORS,
  KIND_LABELS,
  type Task,
  addDays,
  cropColor,
  dayLabel,
  formatDays,
  isLate,
  isValidDay,
  monthGrid,
  monthLabel,
  progress,
  shiftMonth,
  todayBuckets,
  weekLanes,
  weekStart,
} from "@/lib/workplan";

const UUID = /^[0-9a-f-]{36}$/;

function dakarToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());
}

/**
 * Lot 30 : programme de l'agronome. En haut, ce qui compte aujourd'hui ; puis le calendrier
 * (mois ou semaine), une couleur par culture. Un agronome principal voit aussi la charge de
 * l'équipe et peut afficher le programme d'une autre personne.
 */
export async function ProgrammeContent({
  base,
  sp,
  noAccess,
}: {
  /** « /agronome/programme » (espace agronome) ou « /admin/programme » (console). */
  base: string;
  sp: Record<string, string | undefined>;
  /** Où renvoyer quelqu'un qui n'a pas accès au programme. */
  noAccess: string;
}) {
  const api = await getApi();
  const today = dakarToday();
  const view = sp.vue === "semaine" ? "semaine" : "mois";

  const context = await api.GET("/api/v1/agronomy/tasks/context/");
  if (context.response.status === 403) redirect(noAccess);
  const isConsole = context.data?.is_console ?? false;
  const canManage = context.data?.can_manage ?? false;
  const team = context.data?.team ?? [];
  const who = canManage && (sp.personne === "all" || UUID.test(sp.personne ?? "")) ? (sp.personne as string) : "me";

  // Toutes les tâches ouvertes de la personne (pour « Aujourd'hui ») et celles de la période.
  const all = await api.GET("/api/v1/agronomy/tasks/", { params: { query: { assignee: who } } });
  const tasks = all.data ?? [];

  // Jour affiché : celui demandé, sinon aujourd'hui ; avant le 1er jour de travail, ce jour-là.
  const firstStart = tasks.map((t) => t.start_on).sort()[0] ?? null;
  const focus = isValidDay(sp.jour)
    ? sp.jour
    : firstStart && firstStart > today && !tasks.some((t) => t.start_on <= addDays(today, 31))
      ? firstStart
      : today;

  const buckets = todayBuckets(tasks, today);
  const person = team.find((t) => t.person.id === who)?.person;
  const query = (change: Record<string, string>) => {
    const p = new URLSearchParams({
      ...(view === "semaine" ? { vue: "semaine" } : {}),
      ...(who !== "me" ? { personne: who } : sp.personne === "me" ? { personne: "me" } : {}),
      jour: focus,
      ...change,
    });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `${base}?${p.toString()}`;
  };

  return (
    <>
      <PageHeader
        context={dayLabel(today)}
        title={
          who === "all"
            ? "Programme de l'équipe"
            : person
              ? `Programme de ${person.first_name}`
              : isConsole
                ? "Mes tâches en binôme"
                : "Mon agenda"
        }
        description={headline(buckets, tasks.length, firstStart, today, who === "all")}
        actions={
          canManage ? (
            <>
              {isConsole ? (
                <Button asChild variant="secondary">
                  {/* Lot 47 : les tâches menées en binôme avec un agronome. */}
                  <Link href={who === "me" ? `${base}?personne=all` : `${base}?personne=me`}>
                    <UsersRound aria-hidden />
                    {who === "me" ? "Toute l'équipe" : "Mes tâches en binôme"}
                  </Link>
                </Button>
              ) : null}
              {isConsole ? (
              <Button asChild variant="secondary">
                <Link href="/admin/programme/plan">
                  <ClipboardList aria-hidden />
                  Plan de démarrage
                </Link>
              </Button>
              ) : null}
              <Button asChild variant="secondary">
                <Link href={`${base}/nouvelle`}>
                  <Plus aria-hidden />
                  Autre tâche
                </Link>
              </Button>
              {/* Lot 41 : on confie une culture entière ; une tâche isolée reste possible. */}
              <Button asChild variant="gold">
                <Link href={base === "/admin/programme" ? "/admin/programme/cultures" : "/agronome/cultures"}>
                  <Sprout aria-hidden />
                  Confier une culture
                </Link>
              </Button>
            </>
          ) : null
        }
      />

      {sp.annulee ? (
        <p className="mb-4 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">Tâche annulée : elle n&apos;apparaît plus.</p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <TodayStrip buckets={buckets} base={base} />
          <Calendar tasks={tasks} focus={focus} today={today} view={view} query={query} showPerson={who === "all"} base={base} />
        </div>
        <aside className="space-y-5">
          {canManage && team.length ? <TeamLoad team={team} who={who} base={base} /> : null}
          <Card className="rounded-2xl p-5">
            <h2 className="font-display text-[15px] font-bold">Cultures</h2>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              {Object.entries(CROP_COLORS).map(([code, c]) => (
                <li key={code} className="flex items-center gap-2">
                  <span className={cn("size-3 rounded", c.dot)} aria-hidden />
                  {{ rice: "Riz", maize: "Maïs", chili: "Piment", onion: "Oignon", tomato: "Tomate" }[code]}
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  );
}

function headline(
  b: ReturnType<typeof todayBuckets>,
  total: number,
  firstStart: string | null,
  today: string,
  team = false,
) {
  if (!total) return "Aucune tâche pour l'instant : les tâches confiées apparaîtront ici.";
  if (firstStart && firstStart > today && !b.late.length)
    return `${team ? "Les" : "Vos"} premières tâches commencent le ${dayLabel(firstStart, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`;
  const parts = [];
  if (b.late.length) parts.push(`${b.late.length} en retard`);
  if (b.dueToday.length) parts.push(`${b.dueToday.length} à rendre aujourd'hui`);
  if (b.ongoing.length) parts.push(`${b.ongoing.length} en cours`);
  return parts.length ? `${parts.join(", ")}.` : "Rien d'urgent aujourd'hui.";
}

function TodayStrip({ buckets, base }: { buckets: ReturnType<typeof todayBuckets>; base: string }) {
  const cards = [
    { key: "late", label: "En retard", icon: CircleAlert, items: buckets.late, tone: "text-danger" },
    { key: "today", label: "À rendre aujourd'hui", icon: Timer, items: buckets.dueToday, tone: "text-[#8a5a00]" },
    { key: "ongoing", label: "En cours", icon: ListChecks, items: buckets.ongoing, tone: "text-forest" },
    { key: "next", label: "Bientôt", icon: CalendarClock, items: buckets.upcoming, tone: "text-ink" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.key} className="flex min-h-[150px] flex-col rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-muted">{c.label}</p>
            <c.icon className={cn("size-4", c.tone)} aria-hidden />
          </div>
          <p className={cn("tabular mt-1 font-mono text-[26px] leading-8 font-semibold", c.items.length ? c.tone : "text-line-strong")}>
            {c.items.length}
          </p>
          <ul className="mt-1 space-y-1">
            {c.items.slice(0, 2).map((t) => (
              <li key={t.id}>
                <Link href={`${base}/${t.id}`} className="flex items-center gap-1.5 text-[12px] font-semibold hover:text-forest">
                  <span className={cn("size-2 shrink-0 rounded-full", cropColor(t.crop?.code).dot)} aria-hidden />
                  <span className="truncate">{shortTitle(t)}</span>
                </Link>
              </li>
            ))}
            {c.items.length > 2 ? <li className="text-[12px] text-muted">et {c.items.length - 2} autre{c.items.length > 3 ? "s" : ""}</li> : null}
          </ul>
        </Card>
      ))}
    </div>
  );
}

/** « Variétés — Riz : confirmer… » → « Riz · Variétés » pour les petites étiquettes. */
function shortTitle(t: Task) {
  return t.crop ? `${t.crop.name_fr} · ${KIND_LABELS[t.kind] ?? t.title}` : t.title;
}

function Calendar({
  tasks,
  focus,
  today,
  view,
  query,
  showPerson,
  base,
}: {
  base: string;
  tasks: Task[];
  focus: string;
  today: string;
  view: "mois" | "semaine";
  query: (change: Record<string, string>) => string;
  showPerson: boolean;
}) {
  const days = view === "mois" ? monthGrid(focus) : Array.from({ length: 7 }, (_, i) => addDays(weekStart(focus), i));
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  const month = focus.slice(0, 7);
  const prev = view === "mois" ? shiftMonth(focus, -1) : addDays(weekStart(focus), -7);
  const next = view === "mois" ? shiftMonth(focus, 1) : addDays(weekStart(focus), 7);
  const title =
    view === "mois"
      ? monthLabel(focus)
      : `Semaine du ${dayLabel(weekStart(focus), { day: "numeric", month: "long" })}`;
  const maxLanes = view === "mois" ? 3 : 8;

  return (
    <Card className="overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <Link href={query({ jour: prev })} aria-label="Période précédente" className="grid size-9 place-items-center rounded-xl border border-line hover:bg-surface">
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
          <Link href={query({ jour: next })} aria-label="Période suivante" className="grid size-9 place-items-center rounded-xl border border-line hover:bg-surface">
            <ChevronRight className="size-4" aria-hidden />
          </Link>
          <h2 className="ml-1 font-display text-[17px] font-bold first-letter:uppercase">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <Link href={query({ jour: today })} className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-[13px] font-semibold hover:bg-surface">
            Aujourd&apos;hui
          </Link>
          <span className="inline-flex rounded-xl bg-subtle p-1">
            {(["mois", "semaine"] as const).map((v) => (
              <Link
                key={v}
                href={query({ vue: v === "semaine" ? "semaine" : "" })}
                aria-current={view === v ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold",
                  view === v ? "bg-canvas text-forest shadow-card" : "text-muted hover:text-ink",
                )}
              >
                <CalendarRange className="size-4" aria-hidden />
                {v === "mois" ? "Mois" : "Semaine"}
              </Link>
            ))}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-line bg-surface text-center text-[11px] font-bold text-muted uppercase">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
          <span key={d} className="py-2">
            {d}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          {weeks.map((week) => {
            const monday = week[0] ?? focus;
            const { lanes, count } = weekLanes(tasks, monday);
            const shown = lanes.filter((l) => l.lane < maxLanes);
            const hidden = (day: string) => lanes.filter((l) => l.lane >= maxLanes && l.task.start_on <= day && l.task.due_on >= day).length;
            const rowHeight = 34 + Math.min(count, maxLanes) * 30 + (count > maxLanes ? 22 : 0);
            return (
              <div key={monday} className="relative border-b border-line last:border-0" style={{ minHeight: view === "mois" ? Math.max(rowHeight, 118) : Math.max(rowHeight, 260) }}>
                <div className="absolute inset-0 grid grid-cols-7">
                  {week.map((day) => {
                    const outside = view === "mois" && day.slice(0, 7) !== month;
                    const more = hidden(day);
                    return (
                      <div
                        key={day}
                        className={cn(
                          "relative border-r border-line px-2 pt-1.5 last:border-0",
                          outside && "bg-surface/60",
                          day === today && "bg-brand-50/70",
                        )}
                      >
                        <span
                          className={cn(
                            "tabular inline-grid size-6 place-items-center rounded-full font-mono text-[12px]",
                            day === today ? "bg-forest font-bold text-white" : outside ? "text-line-strong" : "text-muted",
                          )}
                        >
                          {Number(day.slice(8))}
                        </span>
                        {more ? (
                          <Link href={query({ vue: "semaine", jour: day })} className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-muted hover:text-forest">
                            +{more}
                          </Link>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="relative grid grid-cols-7 gap-y-1 px-1 pt-9 pb-2" style={{ gridAutoRows: "26px" }}>
                  {shown.map(({ task, col, span, lane }) => {
                    const color = cropColor(task.crop?.code);
                    const late = isLate(task, today);
                    return (
                      <Link
                        key={task.id}
                        href={`${base}/${task.id}`}
                        title={`${task.title} · du ${task.start_on} au ${task.due_on}`}
                        style={{ gridColumn: `${col + 1} / span ${span}`, gridRow: lane + 1 }}
                        className={cn(
                          "mx-0.5 flex min-w-0 items-center gap-1.5 rounded-lg px-2 text-[11.5px] font-semibold shadow-sm transition-[filter] hover:brightness-110",
                          task.status === "done" ? "bg-subtle text-muted line-through" : color.bar,
                          late && "ring-2 ring-danger ring-offset-1",
                        )}
                      >
                        <span className="truncate">
                          {showPerson ? `${task.assignee.first_name} · ` : ""}
                          {shortTitle(task)}
                        </span>
                        <span className="ml-auto hidden shrink-0 opacity-80 sm:inline">{formatDays(task.effort_days)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!tasks.length ? (
        <p className="border-t border-line px-5 py-4 text-center text-[13px] text-muted">Aucune tâche pour l&apos;instant.</p>
      ) : null}
    </Card>
  );
}

function TeamLoad({
  team,
  who,
  base,
}: {
  base: string;
  team: { person: { id: string; first_name: string; last_name: string }; planned_days: string; done_days: string; open: number; late: number; due_this_week: number }[];
  who: string;
}) {
  const max = Math.max(1, ...team.map((t) => Number(t.planned_days)));
  return (
    <Card className="rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-[15px] font-bold">Charge de l&apos;équipe</h2>
        <Link href={`${base}?personne=all`} aria-current={who === "all" ? "true" : undefined} className="text-[12px] font-semibold text-forest hover:underline">
          Tout voir
        </Link>
      </div>
      <ul className="mt-4 space-y-4">
        {team.map((t) => {
          const planned = Number(t.planned_days);
          return (
            <li key={t.person.id}>
              <Link href={`${base}?personne=${t.person.id}`} className={cn("block rounded-xl p-2 -m-2 hover:bg-surface", who === t.person.id && "bg-brand-50")}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14px] font-semibold">
                    {t.person.first_name} {t.person.last_name}
                  </span>
                  <span className="tabular shrink-0 font-mono text-[12px] text-muted">
                    {formatDays(t.done_days)} / {formatDays(t.planned_days)}
                  </span>
                </span>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-subtle" style={{ width: `${(planned / max) * 100}%`, minWidth: planned ? "12%" : "0" }}>
                  <span className="block h-full rounded-full bg-forest" style={{ width: `${progress(t.planned_days, t.done_days)}%` }} />
                </span>
                <span className="mt-1 flex gap-3 text-[12px] text-muted">
                  <span>{t.open} ouverte{t.open > 1 ? "s" : ""}</span>
                  {t.due_this_week ? <span>{t.due_this_week} cette semaine</span> : null}
                  {t.late ? <span className="font-semibold text-danger">{t.late} en retard</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
