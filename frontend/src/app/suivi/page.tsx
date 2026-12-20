import type { Metadata } from "next";

import { FieldInboxClient } from "./field-inbox-client";
import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { INBOX_KINDS, type InboxKind, ageLabel, buildInbox } from "@/lib/field-inbox";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

export const metadata: Metadata = { title: "Suivi terrain" };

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
          all.length ? (
            <>
              <span className="rounded bg-deep px-1.5 py-0.5 font-bold text-gold tabular-nums">
                {all.length}
              </span>{" "}
              élément{all.length > 1 ? "s" : ""} à traiter
              {late ? (
                <>
                  , dont{" "}
                  <span className="rounded bg-deep px-1.5 py-0.5 font-bold text-gold tabular-nums">
                    {late}
                  </span>{" "}
                  depuis plus de 48 h
                </>
              ) : null}
              . Le plus ancien d&apos;abord.
            </>
          ) : (
            "Tout ce qui remonte du terrain arrive ici, le plus ancien d'abord."
          )
        }
      />

      <FieldInboxClient items={all} initialType={type} />
    </AppShell>
  );
}
