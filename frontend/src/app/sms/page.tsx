import type { Metadata } from "next";

import { AppShell, PageHeader } from "@/components/app-shell";
import { SmsFilters, SmsList, SmsSummaryCards } from "@/components/sms-board";
import { Card } from "@/components/ui/card";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";

import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "SMS aux producteurs" };

const STATES = ["sent", "recorded", "queued", "failed", "cancelled"] as const;
type State = (typeof STATES)[number];

/**
 * SMS aux producteurs (lot 17) : bienvenue, alertes, conseil de la semaine, consignes de
 * l'agronome. Le texte exact de chaque SMS, son état, et le renvoi d'un SMS en échec.
 */
export default async function SmsPage({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string }>;
}) {
  const raw = (await searchParams).etat ?? "";
  const etat = (STATES as readonly string[]).includes(raw) ? (raw as State) : undefined;
  const ctx = await loadOrgContext();
  const canView = ctx.can("producers.view");
  const canRetry = ctx.can("producers.manage");
  const [list, summary] = canView
    ? await Promise.all([
        ctx.api.GET("/api/v1/sms/", {
          params: { header: ctx.header, query: { status: etat } },
        }),
        ctx.api.GET("/api/v1/sms/summary/", { params: { header: ctx.header } }),
      ])
    : [null, null];

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/sms"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "SMS aux producteurs"]}
    >
      <PageHeader
        context="Registre"
        title="SMS aux producteurs"
        description="Les producteurs sans smartphone reçoivent par SMS leur code à l'enrôlement, les alertes (pluie, culture, réponse de l'agronome) et un conseil chaque lundi, dans leur langue. L'agent coche l'accord du producteur sur sa fiche."
      />
      {!canView ? (
        <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
          Votre rôle ne permet pas de voir les SMS.
        </Card>
      ) : (
        <>
          {summary?.data ? <SmsSummaryCards summary={summary.data} /> : null}
          <SmsFilters base="/sms" active={etat ?? ""} />
          <SmsList
            rows={list?.data?.results ?? []}
            producerHref={(id) => `/producteurs/${id}`}
            filtered={Boolean(etat)}
            action={canRetry ? (s) => <RetryButton id={s.id} /> : undefined}
          />
        </>
      )}
    </AppShell>
  );
}
