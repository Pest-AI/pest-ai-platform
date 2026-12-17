"use client";

import { useState } from "react";

/**
 * Offre et dates du contrat (lot 24H). Le contrat couvre des campagnes : il commence à
 * l'ouverture de la première campagne et, pour une offre d'une campagne, se termine avec elle.
 * Pour plusieurs campagnes, la fin est celle de la dernière : PEST AI la saisit (ou la laisse vide).
 */

type Offer = {
  id: string;
  name: string;
  duration_seasons?: number | null;
  max_producers?: number | null;
  max_agents?: number | null;
  max_hectares?: string | null;
};
type Campaign = { name: string; start_date: string; end_date?: string | null };

const field =
  "mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

function endFor(offer: Offer | undefined, campaign: Campaign | null): string {
  return offer?.duration_seasons === 1 && campaign?.end_date
    ? campaign.end_date
    : "";
}

export function ContractTerms({
  offers,
  campaign,
  today,
}: {
  offers: Offer[];
  campaign: Campaign | null;
  today: string;
}) {
  const [offerId, setOfferId] = useState(offers[0]?.id ?? "");
  const offer = offers.find((o) => o.id === offerId);
  const [start, setStart] = useState(campaign?.start_date ?? today);
  const [end, setEnd] = useState(endFor(offers[0], campaign));
  const seasons = offer?.duration_seasons;

  return (
    <>
      <fieldset className="sm:col-span-2">
        <legend className="text-[13px] font-semibold">Offre</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {offers.map((o) => (
            <label
              key={o.id}
              className="cursor-pointer rounded-2xl border border-line-strong p-3 has-checked:border-forest has-checked:bg-brand-50"
            >
              <span className="flex items-center gap-2 font-semibold">
                <input
                  type="radio"
                  name="offer"
                  value={o.id}
                  checked={o.id === offerId}
                  onChange={() => {
                    setOfferId(o.id);
                    setEnd(endFor(o, campaign));
                  }}
                  className="size-4 accent-forest"
                />
                {o.name}
              </span>
              <span className="mt-1 block text-[12.5px] text-muted">
                {[
                  o.duration_seasons
                    ? `${o.duration_seasons} campagne${o.duration_seasons > 1 ? "s" : ""}`
                    : "Campagnes sans limite",
                  o.max_producers ? `${o.max_producers} producteurs` : null,
                  o.max_agents ? `${o.max_agents} agents` : null,
                  o.max_hectares ? `${Number(o.max_hectares)} ha` : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="rounded-xl bg-surface px-4 py-3 text-[13px] sm:col-span-2">
        {campaign
          ? seasons === 1
            ? `Ce contrat couvre la campagne « ${campaign.name} » : il commence à son ouverture et se termine avec elle.`
            : `Ce contrat commence à l'ouverture de « ${campaign.name} » et couvre ${seasons ? `${seasons} campagnes` : "les campagnes suivantes sans limite"}. Fin : celle de la dernière campagne couverte, si vous la connaissez.`
          : "Pas encore de première campagne : le contrat commence aujourd'hui. La campagne créée ensuite lui sera rattachée."}
      </p>
      <label className="block">
        <span className="text-[13px] font-semibold">Début</span>
        <input
          name="start_date"
          type="date"
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={field}
        />
      </label>
      <label className="block">
        <span className="text-[13px] font-semibold">Fin (facultatif)</span>
        <input
          name="end_date"
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className={field}
        />
      </label>
    </>
  );
}
