import { Bell, CheckCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { currentWorkspace, getApi, getMe } from "@/lib/api/client";
import { ADMIN_NAV, COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { cn } from "@/lib/utils";

import { markAllRead } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

function when(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Notifications de la personne connectée : demandes, réponses, rappels, cas proposés. */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ tout?: string }> }) {
  const all = (await searchParams).tout === "1";
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  const api = await getApi();
  const { data } = await api.GET("/api/v1/notifications/", { params: { query: all ? {} : { unread: true } } });
  const rows = data?.results ?? [];

  const content = (
    <>
      <PageHeader
        title="Notifications"
        description="Les demandes qui vous attendent, les réponses et les rappels."
        actions={
          rows.some((n) => !n.read_at) ? (
            <form action={markAllRead}>
              <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface">
                <CheckCheck className="size-4" aria-hidden /> Tout marquer comme lu
              </button>
            </form>
          ) : null
        }
      />
      <nav aria-label="Filtre" className="mt-5 flex gap-1.5 text-[13.5px]">
        {(
          [
            ["", "Non lues"],
            ["1", "Toutes"],
          ] as const
        ).map(([value, label]) => {
          const active = (value === "1") === all;
          return (
            <Link
              key={label}
              href={value ? "/notifications?tout=1" : "/notifications"}
              aria-current={active ? "page" : undefined}
              className={cn("inline-flex h-9 items-center rounded-lg px-3 font-semibold", active ? "bg-deep text-white" : "text-muted hover:text-ink")}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      {rows.length ? (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-canvas shadow-card">
          {rows.map((n) => (
            <li key={n.id}>
              <Link href={`/notifications/ouvrir/${n.id}`} className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-surface">
                <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", n.read_at ? "bg-transparent" : n.urgent ? "bg-danger" : "bg-gold")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[15px]", n.read_at ? "font-medium text-muted" : "font-bold")}>{n.title}</span>
                  {n.body ? <span className="mt-0.5 block text-[13.5px] text-muted">{n.body}</span> : null}
                </span>
                <span className="shrink-0 text-[12.5px] text-muted">{when(n.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="mt-4 flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-forest">
            <Bell className="size-6" aria-hidden />
          </span>
          <p className="mt-2 text-[16px] font-bold">{all ? "Aucune notification" : "Tout est lu"}</p>
        </Card>
      )}
    </>
  );

  if (!(await currentWorkspace()) && me.is_platform_admin) {
    return (
      <AppShell
        nav={ADMIN_NAV}
        activeHref="/notifications"
        workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
        user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
        breadcrumbs={["Console d'administration", "Notifications"]}
        spaceLabel="Console Admin"
        search={null}
      >
        {content}
      </AppShell>
    );
  }
  const ctx = await loadOrgContext();
  return (
    <AppShell nav={COOPERATIVE_NAV} activeHref="/notifications" workspace={ctx.shell.workspace} user={ctx.shell.user} breadcrumbs={[ctx.shell.workspace.name, "Notifications"]} search={null}>
      {content}
    </AppShell>
  );
}
