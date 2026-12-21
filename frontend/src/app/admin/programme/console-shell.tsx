import { redirect } from "next/navigation";
import type * as React from "react";

import { AppShell } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";

/** Cadre de la console pour les pages du programme de l'équipe (lot 31). */
export async function ConsoleShell({ crumbs, children }: { crumbs: string[]; children: React.ReactNode }) {
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/programme"
      workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", ...crumbs]}
      spaceLabel="Console Admin"
      search={null}
    >
      {children}
    </AppShell>
  );
}
