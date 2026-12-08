import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { SmsFilters, SmsList, SmsSummaryCards } from "@/components/sms-board";
import { getApi, getMe } from "@/lib/api/client";
import { ADMIN_NAV } from "@/lib/navigation";

export const metadata: Metadata = { title: "SMS · Console d'administration" };

const STATES = ["sent", "recorded", "queued", "failed", "cancelled"] as const;
type State = (typeof STATES)[number];

/** SMS de toute la plateforme (lot 17), état de l'envoi et solde des paquets Orange. */
export default async function AdminSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string }>;
}) {
  const raw = (await searchParams).etat ?? "";
  const etat = (STATES as readonly string[]).includes(raw) ? (raw as State) : undefined;
  const me = await getMe();
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_platform_admin) redirect("/espaces?erreur=acces");
  const api = await getApi();
  const [list, summary] = await Promise.all([
    api.GET("/api/v1/platform/sms/", { params: { query: { status: etat } } }),
    api.GET("/api/v1/platform/sms/summary/"),
  ]);

  return (
    <AppShell
      nav={ADMIN_NAV}
      activeHref="/admin/sms"
      workspace={{
        name: "Console d'administration",
        roleLabel: "Plateforme PEST AI",
        initials: "PA",
        dark: true,
      }}
      user={{ firstName: me.first_name, lastName: me.last_name, roleLabel: "Super-admin" }}
      breadcrumbs={["Console d'administration", "SMS"]}
      spaceLabel="Console Admin"
      search={null}
    >
      <PageHeader
        context="Plateforme PEST AI · Console d'administration"
        title="SMS aux producteurs"
        description="Tous les SMS envoyés par l'API SMS d'Orange Sénégal, toutes coopératives. Les clés se saisissent dans Render (ORANGE_SMS_CLIENT_ID et ORANGE_SMS_CLIENT_SECRET) ; sans elles, les SMS sont seulement enregistrés."
      />
      {summary.data ? <SmsSummaryCards summary={summary.data} /> : null}
      <SmsFilters base="/admin/sms" active={etat ?? ""} />
      <SmsList rows={list.data?.results ?? []} showOrganization filtered={Boolean(etat)} />
    </AppShell>
  );
}
