import { Activity, ArrowRight, GitMerge, LifeBuoy, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { INBOX_KINDS, type InboxKind, ageLabel, buildInbox } from "@/lib/field-inbox";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Suivi terrain" };

const ICONS: Record<InboxKind, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  help: { icon: LifeBuoy, tone: "bg-warning-bg text-warning" },
  declaration: { icon: Package, tone: "bg-brand-50 text-forest" },
  diagnostic: { icon: Activity, tone: "bg-danger-bg text-danger" },
  conflict: { icon: GitMerge, tone: "bg-info-bg text-info" },
};

/**
 * Suivi terrain (lot 23D) : une seule file de tout ce qui attend l'équipe, le plus ancien
 * d'abord, avec un filtre par type. Le traitement se fait dans l'écran de chaque type.
 */
export default async function FieldInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const type = (await searchParams).type ?? "";
  const ctx = await loadOrgContext();
  const header = ctx.header;
  const [help, declarations, diagnostics, conflicts] = await Promise.all([
    ctx.api.GET("/api/v1/help-requests/", { params: { header, query: { status: "open" } } }),
    ctx.api.GET("/api/v1/producer-declarations/", { params: { header, query: { status: "pending" } } }),
    ctx.api.GET("/api/v1/diagnostics/", { params: { header } }),
    ctx.can("sync.conflicts.view")
      ? ctx.api.GET("/api/v1/sync/conflicts/", { params: { header, query: { status: "open" } } })
      : Promise.resolve(null),
  ]);
  const all = buildInbox({
    help: help.data ?? null,
    declarations: declarations.data ?? null,
    diagnostics: diagnostics.data?.results ?? null,
    conflicts: conflicts?.data?.results ?? null,
  });
  const kind = (Object.keys(INBOX_KINDS) as InboxKind[]).find((k) => INBOX_KINDS[k].filter === type) ?? null;
  const items = kind ? all.filter((i) => i.kind === kind) : all;
  const count = (k: InboxKind) => all.filter((i) => i.kind === k).length;
  const now = new Date();
  const late = all.filter((i) => ageLabel(i.createdAt, now).late).length;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/suivi"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Suivi terrain"]}
    >
      <PageHeader
        title="Suivi terrain"
        description={
          all.length
            ? `${all.length} élément${all.length > 1 ? "s" : ""} à traiter${late ? `, dont ${late} depuis plus de 48 h` : ""}. Le plus ancien d'abord.`
            : "Tout ce qui remonte du terrain arrive ici, le plus ancien d'abord."
        }
      />

      <nav aria-label="Type" className="flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-canvas p-1 shadow-card">
        {[["", "À traiter", all.length] as const, ...(Object.keys(INBOX_KINDS) as InboxKind[]).map((k) => [INBOX_KINDS[k].filter, INBOX_KINDS[k].label, count(k)] as const)].map(
          ([value, label, n]) => {
            const active = value === (kind ? INBOX_KINDS[kind].filter : "");
            return (
              <Link
                key={label}
                href={value ? `/suivi?type=${value}` : "/suivi"}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors",
                  active ? "bg-forest font-bold text-white" : "font-medium hover:bg-surface",
                )}
              >
                {label}
                <span className={cn("tabular font-mono text-[12px]", active ? "text-gold" : "text-muted")}>{n}</span>
              </Link>
            );
          },
        )}
      </nav>

      {items.length === 0 ? (
        <Card className="mt-4 px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold">Rien à traiter</p>
          <p className="mt-1 text-[13.5px] text-muted">L&apos;équipe est à jour. Les observations restent consultables dans l&apos;onglet Observations.</p>
        </Card>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Éléments à traiter">
          {items.map((item) => {
            const look = ICONS[item.kind];
            const Icon = look.icon;
            const age = ageLabel(item.createdAt, now);
            return (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.href}
                  className="flex items-center gap-4 rounded-[20px] bg-canvas px-4 py-3.5 shadow-card transition-shadow hover:shadow-pop sm:px-5"
                >
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", look.tone)}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold">{item.title}</span>
                    <span className="block truncate text-[13px] text-muted">{item.detail}</span>
                  </span>
                  <span className={cn("hidden shrink-0 text-[12.5px] font-semibold sm:block", age.late ? "text-warning" : "text-muted")}>
                    {age.label}
                  </span>
                  <span className="hidden h-9 shrink-0 items-center gap-1 rounded-full border border-line-strong px-4 text-[13px] font-bold text-forest sm:inline-flex">
                    {item.action}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
