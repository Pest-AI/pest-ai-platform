/** Campagne proposée dans la barre du haut (sans dépendance serveur : testable). */
export type CampaignOption = { id: string; name: string; status: string; season: string; year: number; start: string; end: string | null };

/**
 * Campagne par défaut, comme le rattachement côté API (agriculture.services.campaign_for) :
 * la campagne « En cours » qui couvre aujourd'hui (la plus récemment commencée) ;
 * sinon la dernière campagne « En cours » déjà commencée ; sinon toutes les campagnes.
 * Une campagne « En cours » qui ne commence que plus tard n'est jamais choisie d'office.
 */
export function defaultCampaign(options: CampaignOption[], today: string): CampaignOption | null {
  const started = options.filter((c) => c.status === "active" && c.start <= today); // options triées, plus récentes d'abord
  return started.find((c) => !c.end || c.end >= today) ?? started[0] ?? null;
}
