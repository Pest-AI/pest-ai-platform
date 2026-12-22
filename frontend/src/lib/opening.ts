/**
 * Assistant « Ouvrir une organisation » (lot 24B, document « Organisation de la plateforme »,
 * parcours A) : 6 étapes, un brouillon enregistré à chaque étape (organisation au statut
 * « pending »), puis l'ouverture (statut « active ») quand tout ce qui est obligatoire est fait.
 *
 * Règle validée le 14/12/2026 : pas d'ouverture sans gérant, agronome référent et au moins un
 * agent terrain. Le contrat (en cours ou à venir) est aussi obligatoire. L'agronome référent est
 * un agronome de l'équipe PEST AI (celui qui valide les diagnostics de l'organisation).
 */

export const STEPS = [
  { key: "identite", label: "Identité" },
  { key: "objectifs", label: "Objectifs" },
  // Lot 24H : la première campagne avant le contrat, qui prend ses dates.
  { key: "campagne", label: "Première campagne" },
  { key: "contrat", label: "Contrat" },
  { key: "equipe", label: "Équipe" },
  { key: "recapitulatif", label: "Récapitulatif" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

export function stepOf(value: string | undefined): StepKey {
  return STEPS.some((s) => s.key === value) ? (value as StepKey) : "identite";
}

export function nextStep(step: StepKey): StepKey {
  const i = STEPS.findIndex((s) => s.key === step);
  return STEPS[Math.min(i + 1, STEPS.length - 1)]!.key;
}

export function previousStep(step: StepKey): StepKey | null {
  const i = STEPS.findIndex((s) => s.key === step);
  return i > 0 ? STEPS[i - 1]!.key : null;
}

type Person = { status: string };
export type OpeningState = {
  organization: {
    name: string;
    agro_zone?: string | null;
    communes?: string[];
    target_members?: number | null;
    target_hectares?: string | null;
    target_crops?: string[];
    managers?: Person[];
    lead?: { id: string } | null;
  } | null;
  contracts: { status: string }[];
  agents: Person[];
  /** Campagnes de l'organisation (lot 24E) ; facultatif à l'ouverture. */
  campaigns?: { id: string }[];
};

export type Check = {
  key: string;
  label: string;
  done: boolean;
  required: boolean;
  step: StepKey;
};

const alive = (p: Person) => p.status === "active" || p.status === "invited";

/** Ce qui est fait et ce qui manque, dans l'ordre des étapes. */
export function checklist(state: OpeningState): Check[] {
  const org = state.organization;
  return [
    {
      key: "name",
      label: "Nom et type",
      done: Boolean(org?.name),
      required: true,
      step: "identite",
    },
    {
      key: "zone",
      label: "Zone agroécologique",
      done: Boolean(org?.agro_zone),
      required: true,
      step: "identite",
    },
    {
      key: "communes",
      label: "Communes",
      done: Boolean(org?.communes?.length),
      required: false,
      step: "identite",
    },
    {
      key: "targets",
      label: "Objectifs (membres, hectares)",
      done: Boolean(org?.target_members && org?.target_hectares),
      required: true,
      step: "objectifs",
    },
    {
      key: "crops",
      label: "Spéculations visées",
      done: Boolean(org?.target_crops?.length),
      required: true,
      step: "objectifs",
    },
    {
      key: "contract",
      label: "Contrat en cours ou à venir",
      done: state.contracts.some((c) =>
        ["active", "expiring", "upcoming"].includes(c.status),
      ),
      required: true,
      step: "contrat",
    },
    {
      key: "campaign",
      label: "Première campagne (d’après une campagne type)",
      done: Boolean(state.campaigns?.length),
      required: false,
      step: "campagne",
    },
    {
      key: "manager",
      label: "Gérant",
      done: (org?.managers ?? []).some(alive),
      required: true,
      step: "equipe",
    },
    {
      key: "lead",
      label: "Agronome référent (équipe PEST AI)",
      done: Boolean(org?.lead),
      required: true,
      step: "equipe",
    },
    {
      key: "agent",
      label: "Au moins un agent terrain",
      done: state.agents.some(alive),
      required: true,
      step: "equipe",
    },
  ];
}

/** Prête à ouvrir : tout ce qui est obligatoire est fait. */
export function readyToOpen(checks: Check[]): boolean {
  return checks.every((c) => c.done || !c.required);
}

/** Une étape est faite quand toutes ses vérifications obligatoires le sont. */
export function stepDone(checks: Check[], step: StepKey): boolean {
  const own = checks.filter((c) => c.step === step && c.required);
  return own.length > 0 && own.every((c) => c.done);
}
