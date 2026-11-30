import { describe, expect, it } from "vitest";

import { type CampaignOption, defaultCampaign } from "./campaign-default";

const c = (id: string, status: string, start: string, end: string | null = null): CampaignOption => ({
  id,
  name: id,
  status,
  season: "rainy",
  year: Number(start.slice(0, 4)),
  start,
  end,
});

describe("defaultCampaign", () => {
  const today = "2026-11-30";

  it("prend la campagne en cours qui couvre aujourd'hui, pas une campagne future marquée en cours", () => {
    const options = [c("hivernage-2027", "active", "2027-06-15"), c("contre-saison", "active", "2026-11-01")];
    expect(defaultCampaign(options, today)?.id).toBe("contre-saison");
  });

  it("ignore une campagne en cours déjà terminée s'il en existe une qui couvre aujourd'hui", () => {
    const options = [c("recente", "active", "2026-11-15"), c("finie", "active", "2026-06-01", "2026-10-31")];
    expect(defaultCampaign(options, today)?.id).toBe("recente");
    expect(defaultCampaign([c("finie", "active", "2026-06-01", "2026-10-31")], today)?.id).toBe("finie");
  });

  it("aucune campagne en cours commencée : toutes les campagnes", () => {
    expect(defaultCampaign([c("prevue", "planned", "2026-01-01"), c("future", "active", "2027-01-01")], today)).toBeNull();
    expect(defaultCampaign([], today)).toBeNull();
  });
});
