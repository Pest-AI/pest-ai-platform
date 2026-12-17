import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApi, getMe } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { formatPhone } from "@/lib/phone";

import { ManageDeviceDialog } from "./device-dialog";

export const metadata: Metadata = {
  title: "Appareils · Console d'administration",
};

const SELECT =
  "h-10 rounded-lg border border-field bg-canvas px-3 text-[14px] text-ink focus:border-brand-800 focus:ring-3 focus:ring-gold/35 focus:outline-none";
const PAGE_SIZE = 50;

const seen = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "jamais";

/**
 * Appareils de terrain (lot 15) : téléphones et navigateurs qui ont envoyé des saisies.
 * Un appareil perdu ou volé est bloqué ici ; il efface les données du compte qu'il garde.
 */
export default async function AdminDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; etat?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const etat = ["active", "lost", "revoked"].includes(sp.etat ?? "")
    ? sp.etat
    : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();
  const { data } = await api.GET("/api/v1/platform/devices/", {
    params: { query: { q: q || undefined, status: etat || undefined, page } },
  });
  const rows = data?.results ?? [];
  const count = data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const href = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (etat) u.set("etat", etat);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/admin/appareils${s ? `?${s}` : ""}`;
  };

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/appareils"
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
      breadcrumbs={["Console d'administration", "Appareils"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="Appareils"
        description="Les téléphones et navigateurs qui ont envoyé des saisies du terrain. Un téléphone perdu ou volé se bloque ici : il ne peut plus rien envoyer ni lire, et il efface les données du compte qu'il garde."
      />
      <form className="mt-6 flex flex-wrap items-center gap-2" role="search">
        <div className="min-w-[240px] flex-1">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Nom ou téléphone du propriétaire"
            aria-label="Rechercher un appareil"
          />
        </div>
        <select
          name="etat"
          defaultValue={etat}
          aria-label="État"
          className={SELECT}
        >
          <option value="">Tous les états</option>
          <option value="active">Actifs</option>
          <option value="lost">Perdus ou volés</option>
          <option value="revoked">Retirés</option>
        </select>
        <Button type="submit">
          <Search aria-hidden />
          Filtrer
        </Button>
      </form>
      <p className="mt-4 text-[13.5px] text-muted">
        {count} appareil{count > 1 ? "s" : ""}
        {q || etat ? " pour ces critères" : ""}
      </p>
      {rows.length === 0 ? (
        <Card className="mt-3 px-6 py-10 text-center text-[14px] text-muted">
          {q || etat
            ? "Aucun appareil ne correspond."
            : "Aucun appareil pour l'instant : ils apparaissent à leur premier envoi de saisies."}
        </Card>
      ) : (
        <Card className="mt-3 divide-y divide-line">
          {rows.map((d) => {
            const label = d.model || d.platform_label;
            return (
              <div
                key={d.id}
                className="flex flex-wrap items-center gap-4 px-5 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">
                    {d.owner.name}{" "}
                    <span className="font-normal text-muted">· {label}</span>
                  </p>
                  <p className="text-[13px] text-muted">
                    {formatPhone(d.owner.phone_number)}
                    {d.organizations.length
                      ? ` · ${d.organizations.join(", ")}`
                      : ""}
                    {d.app_version ? ` · app ${d.app_version}` : ""}
                    {` · dernier envoi ${seen(d.last_seen_at)}`}
                  </p>
                  {d.status !== "active" ? (
                    <p className="text-[13px] text-muted">
                      Bloqué le {seen(d.revoked_at)}
                      {d.revoked_by_name ? ` par ${d.revoked_by_name}` : ""}
                    </p>
                  ) : null}
                </div>
                <StatusPill
                  tone={
                    d.status === "active"
                      ? "success"
                      : d.status === "lost"
                        ? "danger"
                        : "neutral"
                  }
                >
                  {d.status_label}
                </StatusPill>
                <ManageDeviceDialog
                  device={{
                    id: d.id,
                    ownerName: d.owner.name,
                    label,
                    status: d.status,
                  }}
                />
              </div>
            );
          })}
        </Card>
      )}
      {pages > 1 ? (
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
            Page {page} sur {pages}
          </span>
          {page < pages ? (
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
