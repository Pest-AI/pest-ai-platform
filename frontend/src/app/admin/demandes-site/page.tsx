import { Inbox, Mail, Search, Store, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import {
  KINDS,
  STATUSES,
  isKind,
  isStatus,
  kindInfo,
  statusInfo,
} from "@/lib/website-requests";

export const metadata: Metadata = {
  title: "Demandes du site · Console d'administration",
};

/** Lot Site 4B : demandes de démonstration, messages et candidatures reçus par pestai.africa. */
export default async function WebsiteRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const kind = isKind(sp.type) ? sp.type : undefined;
  const status = isStatus(sp.statut) ? sp.statut : undefined;
  const q = (sp.q ?? "").trim().slice(0, 80);

  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");

  const [summaryResult, listResult] = await Promise.all([
    api.GET("/api/v1/platform/website-requests/summary/"),
    api.GET("/api/v1/platform/website-requests/", {
      params: {
        query: {
          ...(kind ? { kind } : {}),
          ...(status ? { status } : {}),
          ...(q ? { q } : {}),
        },
      },
    }),
  ]);
  if (summaryResult.response.status === 403) redirect("/espaces?erreur=acces");
  const summary = summaryResult.data;
  const rows = listResult.data ?? [];

  const href = (next: {
    type?: string | undefined;
    statut?: string | undefined;
  }) => {
    const params = new URLSearchParams();
    const t = "type" in next ? next.type : kind;
    const s = "statut" in next ? next.statut : status;
    if (t) params.set("type", t);
    if (s) params.set("statut", s);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/admin/demandes-site${qs ? `?${qs}` : ""}`;
  };

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/demandes-site"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: "Super-admin",
      }}
      breadcrumbs={["Console d'administration", "Demandes du site"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Demandes du site"
        description="Demandes de démonstration, messages et candidatures de fournisseurs envoyés depuis pestai.africa. Chaque demande reçoit un accusé de réception par e-mail."
      />

      <StatRow>
        <Stat
          label="Nouvelles"
          icon={Inbox}
          iconTone={summary?.new ? "gold" : "night"}
          value={String(summary?.new ?? 0)}
          hint="à prendre en charge"
        />
        <Stat
          label="En cours"
          icon={Mail}
          value={String(summary?.in_progress ?? 0)}
          hint="réponse en préparation"
        />
        <Stat
          label="Démos demandées"
          icon={Sparkles}
          value={String(summary?.by_kind.demo ?? 0)}
          hint="nouvelles"
        />
        <Stat
          label="Fournisseurs"
          icon={Store}
          value={String(summary?.by_kind.supplier ?? 0)}
          hint="nouvelles candidatures"
        />
      </StatRow>

      <Card className="mt-5 rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip href={href({ type: undefined })} on={!kind}>
            Toutes
          </Chip>
          {KINDS.map((k) => (
            <Chip key={k.key} href={href({ type: k.key })} on={kind === k.key}>
              {k.short}
            </Chip>
          ))}
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
          {STATUSES.map((s) => (
            <Chip
              key={s.key}
              href={href({ statut: status === s.key ? undefined : s.key })}
              on={status === s.key}
            >
              {s.label}
            </Chip>
          ))}
          <form
            action="/admin/demandes-site"
            className="ml-auto flex min-w-[14rem] flex-1 items-center gap-2 rounded-xl border border-line-strong px-3 sm:flex-none"
          >
            {kind ? <input type="hidden" name="type" value={kind} /> : null}
            {status ? (
              <input type="hidden" name="statut" value={status} />
            ) : null}
            <Search className="size-4 text-muted" aria-hidden />
            <label className="sr-only" htmlFor="q">
              Rechercher
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Nom, e-mail, organisation"
              className="h-10 w-full bg-transparent text-[14px] focus:outline-none"
            />
          </form>
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden rounded-2xl">
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-[14px] text-muted">
            {kind || status || q
              ? "Aucune demande ne correspond à ces filtres."
              : "Aucune demande reçue pour l'instant."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-[14px]">
              <thead className="bg-surface text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reçue le</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Personne</th>
                  <th className="px-4 py-3 font-semibold">Organisation</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-t border-line hover:bg-surface"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
                      {formatDate(r.created_at)}
                    </td>
                    <td className="px-4 py-3">{kindInfo(r.kind).short}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/demandes-site/${r.id}`}
                        className="font-semibold text-forest hover:underline"
                      >
                        {r.full_name}
                      </Link>
                      <span className="block text-[12px] text-muted">
                        {r.email}
                      </span>
                    </td>
                    <td className="px-4 py-3">{r.organization || "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                          statusInfo(r.status).tone,
                        )}
                      >
                        {statusInfo(r.status).label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}

function Chip({
  href,
  on,
  children,
}: {
  href: string;
  on: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn(
        "rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors",
        on ? "bg-forest text-white" : "bg-surface text-ink hover:bg-subtle",
      )}
    >
      {children}
    </Link>
  );
}
