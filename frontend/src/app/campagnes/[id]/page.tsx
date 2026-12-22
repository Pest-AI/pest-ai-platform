import { FileText, Plus, Ruler, Sprout, Wheat } from "lucide-react";
import type { Metadata } from "next";
import type * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell, PageHeader, Stat, StatRow } from "@/components/app-shell";
import { CampaignJourney } from "@/components/campaign-journey";
import { CampaignNow } from "@/components/campaign-now";
import { type CycleRow, CycleTable } from "@/components/cycle-table";
import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CAMPAIGN_STATUS,
  SEASONS,
  campaignPeriod,
  formatKg,
} from "@/lib/agriculture";
import { campaignJourney } from "@/lib/campaign-journey";
import {
  loadCampaignTiming,
  loadJourneyInput,
} from "@/lib/campaign-journey-data";
import { timeline } from "@/lib/campaign-timing";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { hectares } from "@/lib/parcels";

import { CampaignStatusActions, SpeculationsButton } from "../campaign-dialogs";

type Opened = {
  context: string;
  title: string;
  description?: string;
  node: React.ReactNode;
};

export const metadata: Metadata = { title: "Campagne" };

export default async function CampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    etape?: string;
    etape_erreur?: string;
    formulaire?: string;
  }>;
}) {
  // Lot 39 : un formulaire s'ouvre en page entière (?formulaire=…).
  const formulaire = (await searchParams).formulaire ?? "";
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await loadOrgContext();
  const [campaignResult, cyclesResult, cropsResult] = await Promise.all([
    ctx.api.GET("/api/v1/campaigns/{id}/", {
      params: { header: ctx.header, path: { id } },
    }),
    ctx.api.GET("/api/v1/crop-cycles/", {
      params: { header: ctx.header, query: { campaign: id } },
    }),
    ctx.api.GET("/api/v1/crops/"),
  ]);
  const cropOptions = (cropsResult.data ?? []).map((c) => ({
    code: c.code,
    name: c.name_fr,
  }));
  const campaign = campaignResult.data;
  if (!campaign) notFound();
  const cycles = (cyclesResult.data?.results ?? []) as CycleRow[];
  const st = CAMPAIGN_STATUS[campaign.status] ?? {
    label: campaign.status,
    tone: "neutral" as const,
  };
  const area = cycles.reduce(
    (s, c) =>
      s +
      Number((c as { declared_area_m2?: string | null }).declared_area_m2 ?? 0),
    0,
  );
  const harvest = cycles.reduce(
    (s, c) => s + Number(c.total_harvest_kg ?? 0),
    0,
  );
  const byCrop = Object.entries(
    cycles.reduce<Record<string, number>>(
      (acc, c) => ({
        ...acc,
        [c.crop.name_fr]: (acc[c.crop.name_fr] ?? 0) + 1,
      }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  // Lot 23C : frise des 7 étapes de la campagne.
  // Lot 24F : frise chronométrée (journal des étapes) et enrôlement en trois volets.
  const [journeyInput, timing] = await Promise.all([
    loadJourneyInput(ctx, campaign),
    loadCampaignTiming(ctx, campaign.id),
  ]);
  const line = timeline(
    campaignJourney(journeyInput),
    timing.journal,
    timing.enrolment,
  );
  const canAddCycle =
    ctx.can("crop_cycles.manage") &&
    campaign.status !== "closed" &&
    !campaign.is_archived;

  const opened: Opened | null =
    formulaire === "speculations" &&
    ctx.can("campaigns.manage") &&
    !campaign.is_archived &&
    campaign.status !== "closed"
      ? {
          context: campaign.name,
          title: "Spéculations de la campagne",
          description: "Les cultures suivies pendant cette campagne.",
          node: (
            <SpeculationsButton
              campaignId={campaign.id}
              crops={cropOptions}
              selected={campaign.crops}
              page={{ back: `/campagnes/${campaign.id}` }}
            />
          ),
        }
      : null;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/campagnes"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Campagnes", campaign.name]}
    >
      {opened ? (
        <>
          <PageHeader
            context={opened.context}
            title={opened.title}
            description={opened.description}
          />
          {opened.node}
        </>
      ) : (
        <>
          <PageHeader
            back={{ href: "/campagnes", label: "Campagnes" }}
            context={`${SEASONS[campaign.season_type] ?? campaign.season_type} · ${campaign.year} · ${campaignPeriod(campaign.start_date, campaign.end_date)}`}
            title={campaign.name}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={st.tone}>{st.label}</StatusPill>
                <Button asChild variant="secondary" className="h-10 rounded-xl">
                  <Link href={`/campagnes/${campaign.id}/bilan`}>
                    <FileText aria-hidden />
                    Bilan de campagne
                  </Link>
                </Button>
                {ctx.can("campaigns.manage") && !campaign.is_archived ? (
                  <CampaignStatusActions
                    campaignId={campaign.id}
                    status={campaign.status}
                  />
                ) : null}
                {canAddCycle ? (
                  <Button asChild className="h-10 rounded-xl">
                    <Link href={`/cycles/nouveau?campagne=${campaign.id}`}>
                      <Plus aria-hidden />
                      Nouveau cycle
                    </Link>
                  </Button>
                ) : null}
              </div>
            }
          />

          {sp.etape_erreur ? (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger"
            >
              {sp.etape_erreur === "1" ? "Étape non lancée." : sp.etape_erreur}
            </p>
          ) : null}
          <CampaignJourney steps={line.steps} />
          <CampaignNow
            className="mt-4"
            campaignId={campaign.id}
            campaignStart={campaign.start_date}
            focus={line.focus}
            current={line.current}
            next={line.next}
            journalStarted={line.journalStarted}
            parts={line.parts}
            canManage={ctx.can("campaigns.manage") && !campaign.is_archived}
            closed={campaign.status === "closed"}
            started={line.started}
            back={`/campagnes/${campaign.id}`}
          />

          <StatRow>
            <Stat
              label="Cycles"
              icon={Sprout}
              value={String(cycles.length)}
              hint={`${cycles.filter((c) => c.status === "in_progress").length} en cours`}
            />
            <Stat
              label="Surface déclarée"
              icon={Ruler}
              value={area ? hectares(area) : "—"}
              unit={area ? "ha" : undefined}
              hint="somme des cycles"
            />
            <Stat
              label="Récolté"
              icon={Wheat}
              value={harvest ? formatKg(harvest) : "—"}
              hint="récoltes enregistrées"
            />
          </StatRow>

          {/* Lot 22 : spéculations de la campagne et itinéraires validés pour la saison. */}
          <Card className="mt-5 rounded-2xl px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-[16px] font-semibold">
                Spéculations
              </p>
              {ctx.can("campaigns.manage") &&
              !campaign.is_archived &&
              campaign.status !== "closed" ? (
                <SpeculationsButton
                  campaignId={campaign.id}
                  crops={cropOptions}
                  selected={campaign.crops}
                  href={`/campagnes/${campaign.id}?formulaire=speculations`}
                />
              ) : null}
            </div>
            {campaign.speculations.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-muted">
                Toutes les cultures : aucune spéculation choisie pour cette
                campagne.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {campaign.speculations.map((s) => (
                  <li
                    key={s.code}
                    className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
                  >
                    <span className="text-[14px] font-semibold">{s.name}</span>
                    {s.itineraries.length ? (
                      <span className="flex flex-wrap gap-2 text-[13px]">
                        {s.itineraries.map((i) => (
                          <span
                            key={i.id}
                            className="font-semibold text-forest"
                          >
                            {i.name} (v{i.version})
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-[13px] font-semibold text-[#8a5a00]">
                        Aucun itinéraire validé pour cette saison
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {byCrop.length > 0 ? (
            <Card className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl p-4">
              <span className="mr-1 text-[13px] font-semibold">Cultures</span>
              {byCrop.map(([crop, n]) => (
                <Link
                  key={crop}
                  href={`/cycles?campagne=${campaign.id}&culture=${cycles.find((c) => c.crop.name_fr === crop)?.crop.code ?? ""}`}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-[13px] hover:border-leaf/40"
                >
                  {crop}{" "}
                  <span className="tabular font-mono text-muted">{n}</span>
                </Link>
              ))}
            </Card>
          ) : null}

          <section className="mt-6">
            <h2 className="mb-3 text-[16px] font-semibold">
              Cycles de la campagne
            </h2>
            <CycleTable
              cycles={cycles}
              hideCampaign
              empty={
                canAddCycle
                  ? "Aucun cycle : ajoutez les cultures de vos parcelles avec « Nouveau cycle »."
                  : "Aucun cycle dans cette campagne."
              }
            />
          </section>
        </>
      )}
    </AppShell>
  );
}
