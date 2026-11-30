/**
 * Campagne agricole choisie dans la barre du haut du Web OS (30/11, demande du fondateur).
 *
 * Toutes les pages d'une organisation s'y alignent : observations, Espace agronome, carte et
 * indicateurs de la vue d'ensemble, parcelles cultivées, cycles. Par défaut, la campagne en
 * cours (statut « En cours », la plus récente) ; sinon toutes les campagnes. Le choix est gardé
 * dans un cookie par navigateur ; il ne donne aucun droit (l'API revérifie tout).
 */
import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { currentWorkspace, getApi } from "@/lib/api/client";
import { type CampaignOption, defaultCampaign } from "@/lib/campaign-default";

export const CAMPAIGN_COOKIE = "pestai_campaign";
export const ALL_CAMPAIGNS = "all";
const UUID = /^[0-9a-f-]{36}$/;

export type { CampaignOption } from "@/lib/campaign-default";
export type CampaignScope = {
  options: CampaignOption[];
  /** Campagne choisie ; null = toutes les campagnes. */
  selected: CampaignOption | null;
};

export function isCampaignValue(value: string): boolean {
  return value === ALL_CAMPAIGNS || UUID.test(value);
}

/** Campagne active de la page ; null si l'espace n'a pas accès aux campagnes. */
export const getCampaignScope = cache(async (): Promise<CampaignScope | null> => {
  const workspace = await currentWorkspace();
  if (!workspace) return null;
  const api = await getApi();
  const { data } = await api.GET("/api/v1/campaigns/", { params: { header: { "X-Workspace": workspace } } });
  if (!data) return null;
  const options = [...data.results]
    .filter((c) => !c.is_archived)
    .sort((a, b) => b.start_date.localeCompare(a.start_date))
    .map((c) => ({ id: c.id, name: c.name, status: c.status, season: c.season_type, year: c.year, start: c.start_date, end: c.end_date ?? null }));
  const chosen = (await cookies()).get(CAMPAIGN_COOKIE)?.value ?? "";
  if (chosen === ALL_CAMPAIGNS) return { options, selected: null };
  const explicit = options.find((c) => c.id === chosen);
  if (explicit) return { options, selected: explicit };
  return { options, selected: defaultCampaign(options, new Date().toISOString().slice(0, 10)) };
});
