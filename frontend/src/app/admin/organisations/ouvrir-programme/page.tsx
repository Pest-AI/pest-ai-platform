import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";
import { ORGANIZATION_TYPE_LABELS } from "@/lib/spaces";

import { ProgramWizard } from "./program-wizard";

export const metadata: Metadata = {
  title: "Ouvrir un programme · Console d'administration",
};

const MAX_ORG_PAGES = 20;
const CARRIERS = ["ngo", "institution", "public_agency", "company"];
const PARTICIPANTS = ["cooperative", "union"];

/**
 * Lot 28D (livré au lot 40) : « Ouvrir un programme », assistant pleine page. Porteuse,
 * programme, coopératives, cadre de résultats (lot 43B), gestionnaire, récapitulatif ; rien
 * n'est créé avant la fin.
 */
export default async function OpenProgramPage({
  searchParams,
}: {
  searchParams: Promise<{ porteuse?: string }>;
}) {
  const sp = await searchParams;
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  const carriers: { id: string; name: string; type: string }[] = [];
  const cooperatives: { id: string; name: string; type: string }[] = [];
  for (let page = 1; page <= MAX_ORG_PAGES; page++) {
    const { data, response } = await api.GET(
      "/api/v1/platform/organizations/",
      {
        params: { query: { page } },
      },
    );
    if (response.status === 403) redirect("/espaces?erreur=acces");
    if (!data) break;
    for (const o of data.results) {
      if (o.is_archived || o.status !== "active") continue;
      const row = {
        id: o.id,
        name: o.name,
        type: ORGANIZATION_TYPE_LABELS[o.organization_type] ?? "",
      };
      if (CARRIERS.includes(o.organization_type)) carriers.push(row);
      else if (PARTICIPANTS.includes(o.organization_type))
        cooperatives.push(row);
    }
    if (!data.next) break;
  }
  const [{ data: catalogue }, { data: crops }] = await Promise.all([
    api.GET("/api/v1/platform/indicators/"),
    api.GET("/api/v1/crops/"),
  ]);
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "fr");
  carriers.sort(byName);
  cooperatives.sort(byName);

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/organisations"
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
      breadcrumbs={[
        "Console d'administration",
        "Organisations",
        "Ouvrir un programme",
      ]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        back={{ href: "/admin/organisations", label: "Organisations" }}
        title="Ouvrir un programme"
        description="Six étapes : porteuse, programme, coopératives, cadre de résultats, gestionnaire, récapitulatif. Rien n'est créé avant « Ouvrir le programme »."
      />
      <ProgramWizard
        carriers={carriers}
        cooperatives={cooperatives}
        catalogue={catalogue ?? []}
        crops={(crops ?? []).map((c) => ({ code: c.code, name_fr: c.name_fr }))}
        initialCarrier={
          carriers.some((c) => c.id === sp.porteuse) ? (sp.porteuse ?? "") : ""
        }
      />
    </AppShell>
  );
}
