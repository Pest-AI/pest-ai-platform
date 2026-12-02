import { Search } from "lucide-react";
import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Producteurs · Console d'administration",
};

/**
 * Producteurs du réseau (lot 7) : l'administration PEST AI retrouve un producteur et ouvre son
 * compte (code d'activation, parcelles exploitées ouvertes), comme l'agent terrain.
 */
export default async function AdminProducersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();
  const rows =
    q.length >= 2
      ? ((
          await api.GET("/api/v1/platform/producers/", {
            params: { query: { q } },
          })
        ).data ?? [])
      : [];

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
        description="Retrouvez un producteur de n'importe quelle coopérative et ouvrez son compte : il reçoit un code d'activation et ses parcelles lui sont ouvertes en consultation."
      />
      <form className="mt-6 flex max-w-xl gap-2" role="search">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Identifiant PRD-…, téléphone, nom ou n° d'adhérent"
          aria-label="Rechercher un producteur"
          minLength={2}
        />
        <Button type="submit">
          <Search aria-hidden />
          Rechercher
        </Button>
      </form>
      {q.length >= 2 ? (
        rows.length === 0 ? (
          <Card className="mt-5 px-6 py-10 text-center text-[14px] text-muted">
            Aucun producteur ne correspond à « {q} ».
          </Card>
        ) : (
          <Card className="mt-5 divide-y divide-line">
            {rows.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-4 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">{p.name}</p>
                  <p className="text-[13px] text-muted">
                    <span className="font-mono">{p.producer_code}</span>
                    {p.phone
                      ? ` · ${formatPhone(p.phone)}`
                      : " · sans téléphone"}
                    {p.organizations.length
                      ? ` · ${p.organizations.join(", ")}`
                      : ""}
                  </p>
                </div>
                {p.has_account ? (
                  <StatusPill tone="success">Compte ouvert</StatusPill>
                ) : null}
                {p.status === "active" && p.phone ? (
                  <OpenAccountButton
                    producerId={p.id}
                    firstName={p.name.split(" ")[0] ?? p.name}
                    organization={p.organizations[0] ?? "PEST AI"}
                    hasAccount={p.has_account}
                    scope="platform"
                  />
                ) : null}
              </div>
            ))}
          </Card>
        )
      ) : (
        <p className="mt-5 text-[14px] text-muted">
          Saisissez au moins deux caractères.
        </p>
      )}
    </AppShell>
  );
}
