/**
 * Données du parcours d'une campagne (lot 23C), lues dans les routes existantes de l'API.
 * Une route refusée au rôle de l'utilisateur laisse l'étape concernée sur une valeur neutre.
 */
import "server-only";

import type { JourneyInput } from "@/lib/campaign-journey";
import type { loadOrgContext } from "@/lib/org-context";

type Ctx = Awaited<ReturnType<typeof loadOrgContext>>;

export type JourneyCampaign = {
  id: string;
  status: string;
  start_date: string;
  end_date?: string | null;
  speculations: { name: string; itineraries: unknown[] }[];
};

export async function loadJourneyInput(ctx: Ctx, campaign: JourneyCampaign): Promise<JourneyInput> {
  const header = ctx.header;
  const [contractResult, producersResult, summaryResult, cyclesResult, followResult, oversightResult] = await Promise.all([
    ctx.api.GET("/api/v1/organization/contract/", { params: { header } }),
    ctx.api.GET("/api/v1/producers/", { params: { header } }),
    ctx.api.GET("/api/v1/parcels/summary/", { params: { header } }),
    ctx.api.GET("/api/v1/crop-cycles/", { params: { header, query: { campaign: campaign.id } } }),
    ctx.api.GET("/api/v1/itineraries/follow-up/", { params: { header, query: { campaign: campaign.id } } }),
    ctx.api.GET("/api/v1/organization/oversight/", { params: { header } }),
  ]);
  const contract = contractResult.data;
  return {
    contract: contract
      ? {
          active: Boolean(contract.contract && ["active", "expiring"].includes(contract.contract.status)),
          agents: contract.usage.agents,
        }
      : null,
    campaign: {
      id: campaign.id,
      status: campaign.status,
      start_date: campaign.start_date,
      end_date: campaign.end_date,
      speculations: campaign.speculations.map((s) => ({ name: s.name, hasItinerary: s.itineraries.length > 0 })),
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
