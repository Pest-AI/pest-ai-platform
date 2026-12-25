import { CalendarClock, FilePen, Newspaper, Plus, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getEditorialFrame } from "@/lib/editorial-server";
import {
  KINDS,
  STATUSES,
  isKind,
  isStatus,
  kindInfo,
  statusInfo,
} from "@/lib/site-resources";
import { formatDate } from "@/lib/spaces";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ressources du site · Console" };

/** Lot Ressources : articles du blog et actualités de pestai.africa, rédigés dans la console. */
export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const kind = isKind(sp.type) ? sp.type : undefined;
  const status = isStatus(sp.statut) ? sp.statut : undefined;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const { api, shell, admin } = await getEditorialFrame();

  const [{ data: all }, { data: filtered }] = await Promise.all([
    api.GET("/api/v1/editorial/resources/"),
    api.GET("/api/v1/editorial/resources/", {
      params: {
        query: {
          ...(kind ? { kind } : {}),
          ...(status ? { status } : {}),
          ...(q ? { q } : {}),
        },
      },
    }),
  ]);
  const everything = all ?? [];
  const rows = filtered ?? [];
  const count = (s: string) => everything.filter((r) => r.status === s).length;

  const href = (next: { type?: string | undefined; statut?: string | undefined }) => {
    const params = new URLSearchParams();
    const t = "type" in next ? next.type : kind;
    const s = "statut" in next ? next.statut : status;
    if (t) params.set("type", t);
    if (s) params.set("statut", s);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/admin/ressources${qs ? `?${qs}` : ""}`;
  };

  return (
    <AppShell
      {...shell}
      activeHref="/admin/ressources"
      breadcrumbs={[shell.workspace.name, "Ressources du site"]}
    >
      <PageHeader
        context={admin ? "Plateforme PEST AI · Console d'administration" : "Rédaction du site"}
        title="Ressources du site"
        description="Articles du blog et actualités publiés sur pestai.africa. Rédigez par blocs, vérifiez l'aperçu dans le style du site, puis publiez tout de suite ou à une date choisie."
        actions={
          <div className="flex flex-wrap gap-2">
            {admin ? (
              <Link
                href="/admin/ressources/redacteurs"
                className={buttonVariants({ variant: "secondary" })}
              >
                <Users className="size-4" aria-hidden /> Rédacteurs
              </Link>
            ) : null}
            <Link
              href="/admin/ressources/nouvelle?type=blog"
              className={buttonVariants({ variant: "primary" })}
            >
              <Plus className="size-4" aria-hidden /> Nouvel article
            </Link>
            <Link
              href="/admin/ressources/nouvelle?type=news"
              className={buttonVariants({ variant: "secondary" })}
            >
              <Plus className="size-4" aria-hidden /> Nouvelle actualité
            </Link>
          </div>
        }
      />

      <StatRow>
        <Stat label="Publiées" icon={Newspaper} value={String(count("published"))} hint="en ligne sur le site" />
        <Stat
          label="Programmées"
          icon={CalendarClock}
          value={String(count("scheduled"))}
          hint="en ligne à leur date"
        />
        <Stat
          label="Brouillons"
          icon={FilePen}
          iconTone={count("draft") ? "gold" : "night"}
          value={String(count("draft"))}
          hint="visibles seulement ici"
        />
      </StatRow>

      <Card className="mt-5 rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip href={href({ type: undefined })} on={!kind}>
            Tout
          </Chip>
          {KINDS.map((k) => (
            <Chip key={k.key} href={href({ type: k.key })} on={kind === k.key}>
              {k.label === "Actualité" ? "Actualités" : "Articles du blog"}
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
            action="/admin/ressources"
            className="ml-auto flex min-w-[14rem] flex-1 items-center gap-2 rounded-xl border border-line-strong px-3 sm:flex-none"
          >
            {kind ? <input type="hidden" name="type" value={kind} /> : null}
            {status ? <input type="hidden" name="statut" value={status} /> : null}
            <Search className="size-4 text-muted" aria-hidden />
            <label className="sr-only" htmlFor="q">
              Rechercher
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Titre ou résumé"
              className="h-10 w-full bg-transparent text-[14px] focus:outline-none"
            />
          </form>
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden rounded-2xl">
        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-[14px] text-muted">
              {kind || status || q
                ? "Aucune ressource ne correspond à ces filtres."
                : "Aucune ressource pour l'instant. Commencez par un article ou une actualité."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-[14px]">
              <thead className="bg-surface text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Titre</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Catégorie</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                  <th className="px-4 py-3 font-semibold">Modifiée</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const st = statusInfo(r.status);
                  return (
                    <tr key={r.id} className="border-t border-line hover:bg-surface">
                      <td className="max-w-[26rem] px-4 py-3">
                        <Link
                          href={`/admin/ressources/${r.id}`}
                          className="line-clamp-2 font-semibold text-forest hover:underline"
                        >
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{kindInfo(r.kind).short}</td>
                      <td className="px-4 py-3 text-muted">{r.category}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold", st.tone)}>
                          {st.label}
                        </span>
                        {r.published_at && r.status !== "draft" ? (
                          <span className="ml-2 text-[12px] text-muted">
                            {formatDate(r.published_at)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">
                        {formatDate(r.updated_at)}
                        {r.updated_by_name ? ` · ${r.updated_by_name}` : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}

function Chip({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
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
