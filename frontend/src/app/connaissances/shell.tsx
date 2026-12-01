import { redirect } from "next/navigation";
import type * as React from "react";

import { AppShell } from "@/components/app-shell";
import { getMe } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { ADMIN_NAV, COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

/**
 * Habillage des pages de la base de connaissances : console d'administration pour PEST AI,
 * espace de l'organisation pour un agronome. Sans droit de lecture : retour au choix d'espace.
 */
export async function KnowledgeShell({
  breadcrumbs,
  children,
  activeHref = "/connaissances",
}: {
  breadcrumbs: string[];
  children: React.ReactNode;
  activeHref?: string;
}) {
  const [me, access] = await Promise.all([getMe(), getKnowledgeAccess()]);
  if (!me) redirect("/connexion?erreur=session");
  if (!access.can_view) redirect("/espaces?erreur=acces");
  if (me.is_platform_admin) {
    return (
      <AppShell
        nav={ADMIN_NAV}
        activeHref={activeHref}
        workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
        user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
        breadcrumbs={["Console d'administration", ...breadcrumbs]}
        spaceLabel="Console Admin"
        search={null}
      >
        {children}
      </AppShell>
    );
  }
  const ctx = await loadOrgContext();
  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref={activeHref}
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, ...breadcrumbs]}
      search={null}
    >
      {children}
    </AppShell>
  );
}
