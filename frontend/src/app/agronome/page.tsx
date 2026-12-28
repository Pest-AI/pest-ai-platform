import {
  ArrowRight,
  ArrowUpCircle,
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
  UserPlus,
  Users,
  AlarmClock,
  Layers,
  ListChecks,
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
import { getAgronomistTodo } from "@/lib/agronomist-todo-server";
import { getApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { answerInvitation } from "./actions";

export const metadata: Metadata = { title: "À faire · Agronome" };

/**
 * Lot 25B : « À faire » de l'agronome, une seule liste rangée par urgence (urgent, cette
 * semaine, quand vous pouvez), puis ses chiffres sur 30 jours. Les lignes d'une coopérative
 * s'ouvrent dans l'espace de cette coopérative.
 */
export default async function AgronomistHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const notice = (await searchParams).invitation;
  const ctx = await loadOrgContext();
  const api = await getApi();
  const [todo, summary, me, invites, crops] = await Promise.all([
    getAgronomistTodo(),
    api.GET("/api/v1/agronomist/summary/"),
    api.GET("/api/v1/agronomist/me/"),
    api.GET("/api/v1/agronomist/invitations/"),
    // Lot 41 : les cultures qui lui sont confiées.
    api.GET("/api/v1/agronomy/crops/", { params: { query: { mine: true } } }),
  ]);
  const myCrops = crops.data?.crops ?? [];
  const invitations = invites.data ?? [];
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
          {notice === "refusee" || notice === "erreur" ? (
            <p
              className={cn(
                "mb-5 rounded-xl px-4 py-3 text-[13.5px]",
                notice === "erreur"
                  ? "bg-danger-bg text-danger"
                  : "bg-surface text-muted",
              )}
            >
              {notice === "erreur"
                ? "La réponse à l'invitation n'a pas pu être enregistrée : réessayez."
                : "Invitation refusée : les agronomes principaux sont prévenus."}
            </p>
          ) : null}
          {invitations.map((inv) => (
            <Invitation key={inv.organization} invitation={inv} />
          ))}
          <Section level="urgent" items={groups.urgent} />
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <Section level="week" items={groups.week} />
            <div className="flex flex-col gap-5">
              {reviewer || groups.later.length ? (
                <Section level="later" items={groups.later} compact />
              ) : null}
              {myCrops.length ? (
                <Card className="rounded-[26px] p-6">
                  <div className="flex items-center gap-2">
                    <Sprout className="size-4 text-forest" aria-hidden />
                    <h2 className="flex-1 text-[16px]">Mes cultures</h2>
                    <Link
                      href="/agronome/cultures"
                      className="text-[13px] font-semibold text-forest hover:underline"
                    >
                      Tout voir
                    </Link>
                  </div>
                  <ul className="mt-3 flex flex-col gap-2">
                    {myCrops.map((c) => (
                      <li key={c.crop.code}>
                        <Link
                          href={`/agronome/cultures/${c.crop.code}`}
                          className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-[14px] hover:bg-subtle"
                        >
                          <span className="font-semibold">
                            {c.crop.name_fr}
                          </span>
                          <span
                            className={cn(
                              "text-[13px]",
                              c.late
                                ? "font-semibold text-danger"
                                : "text-muted",
                            )}
                          >
                            {c.late ? `${c.late} en retard · ` : ""}
                            {c.done}/{c.total} rendus
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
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
  escalated: ArrowUpCircle,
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
  // Lot 41 : ses tâches du programme (cultures confiées).
  late_tasks: AlarmClock,
  tasks: ListChecks,
  // Lot 44C : alertes du moteur satellite à valider.
  satellite_signals: Layers,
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

/** Lot 26B : invitation à rejoindre une coopérative comme agronome référent. */
function Invitation({
  invitation,
}: {
  invitation: components["schemas"]["Invitation"];
}) {
  const details = [
    invitation.zone,
    invitation.place,
    `${invitation.producers} producteur${invitation.producers > 1 ? "s" : ""}`,
    invitation.campaign,
  ].filter(Boolean);
  return (
    <Card className="mb-5 flex flex-wrap items-center gap-5 rounded-[26px] p-6 ring-2 ring-gold">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gold">
        <UserPlus className="size-7 text-deep" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-bold text-[#8a5a00]">
          Invitation · envoyée par {invitation.invited_by}
        </p>
        <h2 className="text-[19px]">
          Rejoindre {invitation.name} comme agronome référent
        </h2>
        <p className="mt-0.5 text-[13.5px] text-muted">{details.join(" · ")}</p>
        <p className="mt-0.5 text-[12.5px] text-muted">
          En acceptant : ses diagnostics, sa carte, ses producteurs et ses
          conseils s&apos;ajoutent à votre espace.
        </p>
      </div>
      <form action={answerInvitation} className="flex shrink-0 flex-col gap-2">
        <input
          type="hidden"
          name="organization"
          value={invitation.organization}
        />
        <button
          type="submit"
          name="answer"
          value="accept"
          className="h-11 rounded-full bg-deep px-6 text-[14px] font-bold text-white hover:bg-forest"
        >
          Accepter et rejoindre
        </button>
        <button
          type="submit"
          name="answer"
          value="decline"
          className="h-11 rounded-full border border-line-strong px-6 text-[14px] font-bold hover:bg-surface"
        >
          Refuser
        </button>
      </form>
    </Card>
  );
}
