/**
 * Données du parcours d'une campagne (lot 23C), lues dans les routes existantes de l'API.
 * Une route refusée au rôle de l'utilisateur laisse l'étape concernée sur une valeur neutre.
 */
import "server-only";

import type { JourneyInput } from "@/lib/campaign-journey";
import type { EnrolmentInput, StageEntry } from "@/lib/campaign-timing";
import type { loadOrgContext } from "@/lib/org-context";

type Ctx = Awaited<ReturnType<typeof loadOrgContext>>;

export type JourneyCampaign = {
  id: string;
  status: string;
  start_date: string;
  end_date?: string | null;
  speculations: { name: string; itineraries: unknown[] }[];
};

export async function loadJourneyInput(
  ctx: Ctx,
  campaign: JourneyCampaign,
): Promise<JourneyInput> {
  const header = ctx.header;
  const [
    contractResult,
    producersResult,
    summaryResult,
    cyclesResult,
    followResult,
    oversightResult,
  ] = await Promise.all([
    ctx.api.GET("/api/v1/organization/contract/", { params: { header } }),
    ctx.api.GET("/api/v1/producers/", { params: { header } }),
    ctx.api.GET("/api/v1/parcels/summary/", { params: { header } }),
    ctx.api.GET("/api/v1/crop-cycles/", {
      params: { header, query: { campaign: campaign.id } },
    }),
    ctx.api.GET("/api/v1/itineraries/follow-up/", {
      params: { header, query: { campaign: campaign.id } },
    }),
    ctx.api.GET("/api/v1/organization/oversight/", { params: { header } }),
  ]);
  const contract = contractResult.data;
  return {
    contract: contract
      ? {
          active: Boolean(
            contract.contract &&
            ["active", "expiring"].includes(contract.contract.status),
          ),
          agents: contract.usage.agents,
        }
      : null,
    campaign: {
      id: campaign.id,
      status: campaign.status,
      start_date: campaign.start_date,
      end_date: campaign.end_date,
      speculations: campaign.speculations.map((s) => ({
        name: s.name,
        hasItinerary: s.itineraries.length > 0,
      })),
    },
    producers: producersResult.data ? producersResult.data.count : null,
    parcels: summaryResult.data ? summaryResult.data.count : null,
    cycles: (cyclesResult.data?.results ?? []).map((c) => ({
      status: c.status,
      harvested: Number(c.total_harvest_kg ?? 0) > 0,
    })),
    late: followResult.data?.totals?.late ?? 0,
    helpOpen: oversightResult.data?.help_open ?? 0,
  };
}

/**
 * Lot 24F : journal daté des étapes et enrôlement en trois volets. Une route refusée au rôle
 * (fiche de l'organisation, par exemple) laisse le volet concerné sans objectif.
 */
export async function loadCampaignTiming(
  ctx: Ctx,
  campaignId: string,
): Promise<{ journal: StageEntry[]; enrolment: EnrolmentInput }> {
  const header = ctx.header;
  const [
    stagesResult,
    orgResult,
    contractResult,
    producersResult,
    accountsResult,
    summaryResult,
    rosterResult,
  ] = await Promise.all([
    ctx.api.GET("/api/v1/campaigns/{id}/stages/", {
      params: { header, path: { id: campaignId } },
    }),
    ctx.api.GET("/api/v1/organization/", { params: { header } }),
    ctx.api.GET("/api/v1/organization/contract/", { params: { header } }),
    ctx.api.GET("/api/v1/producers/", { params: { header } }),
    ctx.api.GET("/api/v1/producers/", {
      params: { header, query: { account: true } },
    }),
    ctx.api.GET("/api/v1/parcels/summary/", { params: { header } }),
    // Lot 24J : ré-enrôlement (refusé à un rôle sans accès aux producteurs : volet sans).
    ctx.api.GET("/api/v1/campaigns/{id}/enrolment/", {
      params: { header, path: { id: campaignId } },
    }),
  ]);
  const org = orgResult.data;
  const summary = summaryResult.data;
  return {
    journal: (stagesResult.data ?? []) as StageEntry[],
    enrolment: {
      organization: org
        ? {
            hasZone: Boolean(org.agro_zone),
            targetMembers: org.target_members ?? null,
            targetHectares: org.target_hectares
              ? Number(org.target_hectares)
              : null,
          }
        : null,
      agents: contractResult.data ? contractResult.data.usage.agents : null,
      producers: producersResult.data ? producersResult.data.count : null,
      accounts: accountsResult.data ? accountsResult.data.count : null,
      parcels: summary
        ? {
            count: summary.count,
            active: summary.by_status?.active ?? 0,
            toReview: summary.to_review,
            areaHa: Number(summary.total_area_m2) / 10_000,
          }
        : null,
      roster: rosterResult.data ? rosterResult.data.counts : null,
      rosterHref: rosterResult.data
        ? `/campagnes/${campaignId}/enrolement`
        : undefined,
    },
  };
}
