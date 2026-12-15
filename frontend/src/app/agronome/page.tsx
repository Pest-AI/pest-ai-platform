import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  Inbox,
  Leaf,
  MessageCircle,
  Route,
  RotateCcw,
  Sprout,
  TriangleAlert,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import {
  LEVELS,
  type TodoItem,
  byLevel,
  isStrong,
  rowTone,
  todoHeadline,
} from "@/lib/agronomist-todo";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "À faire · Agronome" };

/**
 * Lot 25B : « À faire » de l'agronome, une seule liste rangée par urgence (urgent, cette
 * semaine, quand vous pouvez), puis ses chiffres sur 30 jours. Les lignes d'une coopérative
 * s'ouvrent dans l'espace de cette coopérative.
 */
export default async function AgronomistHomePage() {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [todo, summary, me] = await Promise.all([
    api.GET("/api/v1/agronomist/todo/"),
    api.GET("/api/v1/agronomist/summary/"),
    api.GET("/api/v1/agronomist/me/"),
  ]);
  const items = todo.data?.items ?? [];
  const groups = byLevel(items);
  const s = summary.data;
  const reviewer = me.data?.is_reviewer ?? false;
  const coops = s?.organizations.length ?? 0;
  const today = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Dakar",
  }).format(new Date());
  const context = [
    today.charAt(0).toUpperCase() + today.slice(1),
    coops
      ? `${coops} coopérative${coops > 1 ? "s" : ""} suivie${coops > 1 ? "s" : ""}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "À faire"]}
      search={null}
    >
      <PageHeader
        context={context}
        title={`Bonjour ${ctx.shell.user.firstName}`}
        description={
          todo.error
            ? "Votre liste n'a pas pu être chargée."
            : todoHeadline(items)
        }
      />

      {todo.error ? (
        <Card className="p-6 text-[14px] text-muted">
          La liste « À faire » est indisponible pour le moment. Rechargez la
          page dans un instant.
        </Card>
      ) : (
        <>
          <Section level="urgent" items={groups.urgent} />
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <Section level="week" items={groups.week} />
            <div className="flex flex-col gap-5">
              {reviewer || groups.later.length ? (
                <Section level="later" items={groups.later} compact />
              ) : null}
              {s ? (
                <Card className="rounded-[26px] p-6">
                  <h2 className="text-[16px]">Mes 30 derniers jours</h2>
                  <p className="mt-2 text-[15px] font-semibold">
                    {s.reviewed_30d} diagnostic
                    {s.reviewed_30d > 1 ? "s" : ""}
                    {s.median_response_hours === null
                      ? ""
                      : `, réponse en ${s.median_response_hours} h`}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    Accord avec l&apos;IA :{" "}
                    {s.ai_agreement_rate === null
                      ? "pas encore mesuré"
                      : `${Math.round(s.ai_agreement_rate * 100)} %`}
                    . Il mesure la fiabilité de l&apos;IA, pas la vôtre.
                  </p>
                </Card>
              ) : null}
            </div>
          </div>
          {!reviewer ? (
            <p className="mt-5 flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
              <Leaf className="size-4" aria-hidden /> Vous consultez : la
              validation est réservée aux agronomes affectés à PEST AI.
            </p>
          ) : null}
        </>
      )}
    </AppShell>
  );
}

const DOT = {
  urgent: "bg-danger",
  week: "bg-gold",
  later: "bg-leaf",
} as const;

function Section({
  level,
  items,
  compact,
}: {
  level: TodoItem["level"];
  items: TodoItem[];
  compact?: boolean;
}) {
  const meta = LEVELS.find((l) => l.level === level)!;
  return (
    <Card className="rounded-[26px] p-6">
      <div className="mb-3 flex items-center gap-2">
        <span className={cn("size-2.5 rounded-full", DOT[level])} />
        <h2 className="flex-1 text-[16px]">{meta.title}</h2>
        <span className="text-[13px] text-muted">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl bg-surface px-4 py-3 text-[13.5px] text-muted">
          {meta.empty}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.key}>
              <Row item={item} compact={compact} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const ICONS: Record<
  TodoItem["kind"],
  React.ComponentType<{ className?: string }>
> = {
  urgent_diagnostics: TriangleAlert,
  prepare_campaign: CalendarDays,
  my_requests: Inbox,
  followups: RotateCcw,
  late_cycles: Clock,
  missing_calendar: CalendarDays,
  help_requests: MessageCircle,
  shared_queue: Users,
  knowledge: BookOpen,
  calendars_to_validate: CalendarDays,
  itineraries_to_validate: Route,
};

const ROW = {
  danger: "bg-danger-bg",
  warning: "bg-warning-bg",
  plain: "bg-surface",
} as const;

const ICON_TONE = {
  danger: "text-danger",
  warning: "text-[#8a5a00]",
  plain: "text-forest",
} as const;

function Row({ item, compact }: { item: TodoItem; compact?: boolean }) {
  const tone = rowTone(item);
  const Icon = ICONS[item.kind] ?? Sprout;
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-xl px-4 py-3",
        ROW[tone],
        compact && "gap-3",
      )}
    >
      <Icon className={cn("size-5 shrink-0", ICON_TONE[tone])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">{item.title}</p>
        {item.detail ? (
          <p className="text-[12.5px] text-muted">{item.detail}</p>
        ) : null}
      </div>
      <Go item={item} />
    </div>
  );
}

function Go({ item }: { item: TodoItem }) {
  const strong = isStrong(item);
  const className = cn(
    "inline-flex shrink-0 items-center gap-1.5 text-[13px] font-bold",
    strong
      ? cn(
          "h-9 rounded-full px-4",
          item.kind === "prepare_campaign"
            ? "bg-gold text-deep hover:brightness-95"
            : "bg-deep text-white hover:bg-forest",
        )
      : "text-forest hover:underline",
  );
  const label = (
    <>
      {item.action}
      {strong ? null : <ArrowRight className="size-3.5" aria-hidden />}
    </>
  );
  // Ligne d'une coopérative : on entre dans son espace, puis on ouvre la page.
  if (item.organization) {
    return (
      <form action="/api/session/workspace" method="post">
        <input
          type="hidden"
          name="workspace"
          value={`org:${item.organization}`}
        />
        <input type="hidden" name="next" value={item.href} />
        <button type="submit" className={className}>
          {label}
        </button>
      </form>
    );
  }
  return (
    <Link href={item.href} className={className}>
      {label}
    </Link>
  );
}
