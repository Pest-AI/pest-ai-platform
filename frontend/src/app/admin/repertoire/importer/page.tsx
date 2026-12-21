import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";

import { ImportFlow } from "./import-flow";

export const metadata: Metadata = {
  title: "Importer un registre · Répertoire · Console d'administration",
};

export default async function ImportRegistryPage() {
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/repertoire"
      workspace={{ name: "Console d'administration", roleLabel: "Plateforme PEST AI", initials: "PA", dark: true }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", "Répertoire", "Importer un registre"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: "/admin/repertoire", label: "Répertoire des coopératives" }}
        title="Importer un registre"
        description="Classeur Excel des coopératives immatriculées. Vous voyez d'abord l'aperçu : rien n'est créé avant votre confirmation."
      />
      <ImportFlow />
    </AppShell>
  );
}
