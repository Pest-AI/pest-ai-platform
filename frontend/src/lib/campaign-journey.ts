/**
 * Parcours d'accompagnement d'une campagne en 7 étapes (lot 23C, voir
 * « PEST-AI-OS-Lot23-Architecture-Web-OS ») : ouverture, préparation, enrôlement, mise en place,
 * suivi, récolte, bilan. Chaque étape est faite, en cours, bloquée ou à venir, avec une ligne
 * d'explication et l'écran où agir. Calculé dans le Web OS à partir des données existantes.
 */

export type JourneyState = "done" | "current" | "blocked" | "todo";
export type JourneyStep = { key: string; label: string; state: JourneyState; detail: string; href?: string };

export type JourneyInput = {
  /** Contrat PEST AI en cours et agents terrain qu'il compte. null : inconnu (rôle). */
  contract: { active: boolean; agents: number } | null;
  campaign: {
    id: string;
    status: "planned" | "active" | "closed" | string;
    start_date: string;
    end_date?: string | null;
    /** Spéculations choisies et, pour chacune, si un itinéraire est validé pour la saison. */
    speculations: { name: string; hasItinerary: boolean }[];
  };
  producers: number | null;
  parcels: number | null;
  cycles: { status: string; harvested: boolean }[];
  /** Cycles en retard (suivi des itinéraires) et demandes d'aide en attente. */
  late: number;
  helpOpen: number;
};

const plural = (n: number, word: string) => `${n.toLocaleString("fr-FR")} ${word}${n > 1 ? "s" : ""}`;

export function campaignJourney(input: JourneyInput, today = new Date()): JourneyStep[] {
  const { contract, campaign, cycles } = input;
  const id = campaign.id;
  const closed = campaign.status === "closed";
  const started = campaign.status !== "planned";
  const live = cycles.filter((c) => c.status !== "abandoned");
  const harvested = live.filter((c) => c.harvested || c.status === "harvested").length;
  const growing = live.filter((c) => c.status === "in_progress").length;
  const ended = campaign.end_date ? new Date(campaign.end_date) < today : false;

  const steps: JourneyStep[] = [];

  // 1. Ouverture (PEST AI) : contrat et équipe affectée.
  steps.push(
    contract === null
      ? { key: "opening", label: "Ouverture", state: "done", detail: "Gérée par PEST AI" }
      : contract.active && contract.agents > 0
        ? { key: "opening", label: "Ouverture", state: "done", detail: `Contrat actif, ${plural(contract.agents, "agent")}` }
        : {
            key: "opening",
            label: "Ouverture",
            state: "blocked",
            detail: contract.active ? "Aucun agent terrain affecté" : "Pas de contrat PEST AI en cours",
          },
  );

  // 2. Préparation : spéculations et itinéraires validés.
  const missing = campaign.speculations.filter((s) => !s.hasItinerary);
  steps.push(
    campaign.speculations.length === 0
      ? { key: "preparation", label: "Préparation", state: "current", detail: "Choisir les spéculations", href: `/campagnes/${id}` }
      : missing.length
        ? {
            key: "preparation",
            label: "Préparation",
            state: "blocked",
            detail: `Itinéraire manquant : ${missing.map((s) => s.name).join(", ")}`,
            href: `/campagnes/${id}`,
          }
        : {
            key: "preparation",
            label: "Préparation",
            state: "done",
            detail: `${plural(campaign.speculations.length, "spéculation")}, itinéraires validés`,
          },
  );

  // 3. Enrôlement (agent) : producteurs et parcelles AgroID.
  const producers = input.producers ?? 0;
  const parcels = input.parcels ?? 0;
  steps.push(
    producers && parcels
      ? {
          key: "enrolment",
          label: "Enrôlement",
          state: "done",
          detail: `${plural(producers, "producteur")}, ${plural(parcels, "AgroID")}`,
          href: "/producteurs",
        }
      : {
          key: "enrolment",
          label: "Enrôlement",
          state: "current",
          detail: producers ? "Cartographier les parcelles" : "Enregistrer les producteurs",
          href: producers ? "/parcelles" : "/producteurs",
        },
  );

  // 4. Mise en place : cycles de culture démarrés.
  steps.push(
    live.length
      ? { key: "setup", label: "Mise en place", state: "done", detail: `${plural(live.length, "cycle")} de culture`, href: `/cycles?campagne=${id}` }
      : {
          key: "setup",
          label: "Mise en place",
          state: started ? "current" : "todo",
          detail: "Démarrer les cycles de culture",
          href: `/cycles/nouveau?campagne=${id}`,
        },
  );

  // 5. Suivi : itinéraires, diagnostics, demandes d'aide.
  const alerts = [input.late ? `${plural(input.late, "champ")} en retard` : "", input.helpOpen ? `${plural(input.helpOpen, "demande")} d'aide` : ""]
    .filter(Boolean)
    .join(", ");
  const followDone = closed || (live.length > 0 && harvested === live.length);
  steps.push(
    followDone
      ? { key: "follow", label: "Suivi", state: "done", detail: "Saison suivie jusqu'à la récolte" }
      : growing || (started && live.length)
        ? {
            key: "follow",
            label: "Suivi",
            state: alerts ? "blocked" : "current",
            detail: alerts || "Tous les champs sont à jour",
            href: input.helpOpen ? "/demandes-aide" : "/itineraires",
          }
        : { key: "follow", label: "Suivi", state: "todo", detail: "Pendant la saison" },
  );

  // 6. Récolte : déclarations et confirmations.
  steps.push(
    live.length && harvested === live.length
      ? { key: "harvest", label: "Récolte", state: "done", detail: `${plural(harvested, "cycle")} récolté${harvested > 1 ? "s" : ""}`, href: "/rendements" }
      : harvested
        ? { key: "harvest", label: "Récolte", state: "current", detail: `${harvested} / ${live.length} cycles récoltés`, href: "/rendements" }
        : { key: "harvest", label: "Récolte", state: "todo", detail: campaign.end_date ? "Avant la fin de campagne" : "En fin de saison" },
  );

  // 7. Bilan : clôture et rapport.
  steps.push(
    closed
      ? { key: "report", label: "Bilan", state: "done", detail: "Campagne clôturée", href: `/campagnes/${id}/bilan` }
      : ended || (live.length && harvested === live.length)
        ? { key: "report", label: "Bilan", state: "current", detail: "Clôturer et partager le bilan", href: `/campagnes/${id}/bilan` }
        : { key: "report", label: "Bilan", state: "todo", detail: "Fin de campagne" },
  );

  return steps;
}

/** Étape à mettre en avant : la première bloquée, sinon la première en cours. */
export function focusStep(steps: JourneyStep[]): JourneyStep | null {
  return steps.find((s) => s.state === "blocked") ?? steps.find((s) => s.state === "current") ?? null;
}
