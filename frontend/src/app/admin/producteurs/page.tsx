import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OpenAccountButton } from "@/app/producteurs/[id]/account-dialog";
import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApi, getMe } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";
import { formatDate } from "@/lib/spaces";

export const metadata: Metadata = {
  title: "Producteurs · Console d'administration",
};

const SELECT =
  "h-10 rounded-lg border border-field bg-canvas px-3 text-[14px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";

/**
 * Producteurs du réseau (lot 8) : liste complète, les plus récents d'abord, filtres par
 * organisation et compte, recherche facultative ; ouverture du compte comme l'agent.
 */
export default async function AdminProducersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    organisation?: string;
    compte?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const organization = sp.organisation ?? "";
  const account =
    sp.compte === "oui" ? "yes" : sp.compte === "non" ? "no" : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();
  const [{ data }, orgs] = await Promise.all([
    api.GET("/api/v1/platform/producers/", {
      params: {
        query: {
          q: q || undefined,
          organization: organization || undefined,
          account,
          page,
        },
      },
    }),
    api.GET("/api/v1/platform/organizations/", {
      params: { query: { page: 1 } },
    }),
  ]);
  const rows = data?.results ?? [];
  const options = (orgs.data?.results ?? []).filter(
    (o) => !o.is_archived && o.organization_type !== "pest_ai",
  );
  const href = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (organization) u.set("organisation", organization);
    if (sp.compte) u.set("compte", sp.compte);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/admin/producteurs${s ? `?${s}` : ""}`;
  };

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/producteurs"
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
      breadcrumbs={["Console d'administration", "Producteurs"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Producteurs"
        description="Tous les producteurs du réseau, les derniers enregistrés en premier. Ouvrez le compte d'un producteur : il reçoit un code d'activation et ses parcelles lui sont ouvertes en consultation."
      />
      <form className="mt-6 flex flex-wrap items-center gap-2" role="search">
        <div className="min-w-[240px] flex-1">
          <Input
            name="q"
            defaultValue={q}
            placeholder="PRD-…, téléphone, nom ou n° d'adhérent"
            aria-label="Rechercher un producteur"
          />
        </div>
        <select
          name="organisation"
          defaultValue={organization}
          aria-label="Organisation"
          className={SELECT}
        >
          <option value="">Toutes les organisations</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.short_name || o.name}
            </option>
          ))}
        </select>
        <select
          name="compte"
          defaultValue={sp.compte ?? ""}
          aria-label="Compte"
          className={SELECT}
        >
          <option value="">Avec ou sans compte</option>
          <option value="oui">Compte ouvert</option>
          <option value="non">Sans compte</option>
        </select>
        <Button type="submit">
          <Search aria-hidden />
          Filtrer
        </Button>
      </form>
      <p className="mt-4 text-[13.5px] text-muted">
        {data?.count ?? 0} producteur{(data?.count ?? 0) > 1 ? "s" : ""}
        {q || organization || account
          ? " pour ces critères"
          : " dans le réseau"}
      </p>
      {rows.length === 0 ? (
        <Card className="mt-3 px-6 py-10 text-center text-[14px] text-muted">
          Aucun producteur ne correspond.
        </Card>
      ) : (
        <Card className="mt-3 divide-y divide-line">
          {rows.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-4 px-5 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{p.name}</p>
                <p className="text-[13px] text-muted">
                  <span className="font-mono">{p.producer_code}</span>
                  {p.phone ? ` · ${formatPhone(p.phone)}` : " · sans téléphone"}
                  {p.organizations.length
                    ? ` · ${p.organizations.map((o) => o.name).join(", ")}`
                    : ""}
                  {` · ajouté le ${formatDate(p.created_at)}`}
                </p>
              </div>
              {p.has_account ? (
                <StatusPill tone="success">Compte ouvert</StatusPill>
              ) : null}
              {p.status === "active" && p.phone ? (
                <OpenAccountButton
                  producerId={p.id}
                  firstName={p.name.split(" ")[0] ?? p.name}
                  organization={p.organizations[0]?.name ?? "PEST AI"}
                  hasAccount={p.has_account}
                  scope="platform"
                />
              ) : null}
            </div>
          ))}
        </Card>
      )}
      {(data?.pages ?? 1) > 1 ? (
        <nav
          className="mt-4 flex items-center justify-end gap-3 text-[14px]"
          aria-label="Pages"
        >
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
            >
              <ChevronLeft className="size-4" aria-hidden />
              Précédente
            </Link>
          ) : null}
          <span className="text-muted">
            Page {page} sur {data?.pages}
          </span>
          {page < (data?.pages ?? 1) ? (
            <Link
              href={href(page + 1)}
              className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
            >
              Suivante
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </AppShell>
  );
}
