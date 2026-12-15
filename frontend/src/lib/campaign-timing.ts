/**
 * Frise chronométrée et « Ce qu'il faut faire maintenant » (lot 24F, document « Organisation de
 * la plateforme » §4). Le journal des étapes (API, lot 24A) donne les dates, la durée prévue,
 * les jours passés et le retard ; le parcours du lot 23C donne l'état calculé de chaque étape.
 */
import type { JourneyStep } from "@/lib/campaign-journey";

export const STAGES = [
  "opening",
  "preparation",
  "enrolment",
  "setup",
  "follow",
  "harvest",
  "report",
] as const;
export type StageCode = (typeof STAGES)[number];

export type StageEntry = {
  stage: StageCode;
  label: string;
  state: "done" | "current" | "todo";
  started_on: string | null;
  ended_on: string | null;
  planned_days: number | null;
  elapsed_days: number | null;
  overdue_days: number;
  responsible: { id: string; name: string } | null;
};

/** Responsable prévu de chaque étape (tableau validé le 14/12/2026). */
export const STAGE_OWNER: Record<StageCode, string> = {
  opening: "PEST AI",
  preparation: "Agronome et PEST AI",
  enrolment: "Agent terrain",
  setup: "Agent terrain",
  follow: "Agent, agronome et producteur",
  harvest: "Producteur puis agent",
  report: "PEST AI et coopérative",
};

const DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const short = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`));

/** Ligne de temps d'une étape : « Depuis le 3 déc. · jour 12 sur 21 », « Faite en 9 jours »… */
export function timingLine(e: StageEntry): string {
  if (e.state === "todo")
    return e.planned_days
      ? `Prévue : ${e.planned_days} jours`
      : "Selon le calendrier";
  if (e.state === "done") {
    return e.elapsed_days
      ? `Faite en ${e.elapsed_days} jour${e.elapsed_days > 1 ? "s" : ""}`
      : "Faite";
  }
  const since = e.started_on ? `Depuis le ${short(e.started_on)}` : "En cours";
  if (!e.elapsed_days) return since;
  return e.planned_days
    ? `${since} · jour ${e.elapsed_days} sur ${e.planned_days}`
    : `${since} · jour ${e.elapsed_days}`;
}

/** Étape en cours dans le journal, sinon null (frise pas encore lancée). */
export function currentStage(journal: StageEntry[]): StageEntry | null {
  return journal.find((e) => e.state === "current") ?? null;
}

/** Étape à lancer ensuite : la première jamais commencée après la dernière commencée. */
export function nextStage(journal: StageEntry[]): StageEntry | null {
  let last = -1;
  journal.forEach((e, i) => {
    if (e.started_on) last = i;
  });
  return journal.slice(last + 1).find((e) => !e.started_on) ?? null;
}

/** Date d'entrée proposée : jamais dans le futur ; la frise commence au début de la campagne. */
export function startDateFor(
  campaignStart: string,
  journalStarted: boolean,
  today: string,
): string {
  return !journalStarted && campaignStart < today ? campaignStart : today;
}

export type TimedStep = JourneyStep & {
  timing?: string;
  overdue: number;
  owner: string;
  responsible?: string;
};

/** Ajoute le chronomètre du journal à chaque étape du parcours. */
export function withTiming(
  steps: JourneyStep[],
  journal: StageEntry[],
): TimedStep[] {
  const byStage = new Map(journal.map((e) => [e.stage, e]));
  return steps.map((step) => {
    const e = byStage.get(step.key as StageCode);
    return {
      ...step,
      owner: STAGE_OWNER[step.key as StageCode] ?? "",
      timing:
        e && journal.some((x) => x.started_on) ? timingLine(e) : undefined,
      overdue: e?.state === "current" ? e.overdue_days : 0,
      responsible: e?.responsible?.name,
    };
  });
}

// ── Enrôlement en trois volets ─────────────────────────────────────────────

export type EnrolmentInput = {
  organization: {
    hasZone: boolean;
    targetMembers: number | null;
    targetHectares: number | null;
  } | null;
  agents: number | null;
  producers: number | null;
  accounts: number | null;
  parcels: {
    count: number;
    active: number;
    toReview: number;
    areaHa: number;
  } | null; /** Lot 24J : ré-enrôlement de la campagne (comptes du serveur). */
  roster?: {
    previous: number;
    returning: number;
    new: number;
    left: number;
    pending: number;
  } | null;
  rosterHref?: string;
};

export type Gauge = {
  label: string;
  value: number;
  target: number | null;
  unit?: string;
  hint?: string;
};
export type Part = {
  key: string;
  title: string;
  done: boolean;
  gauges: Gauge[];
  href?: string;
};

const pct = (value: number, target: number | null) =>
  target && target > 0
    ? Math.min(100, Math.round((value / target) * 100))
    : null;

/** Part remplie d'une jauge, de 0 à 100 ; null sans objectif. */
export function gaugePercent(g: Gauge): number | null {
  return pct(g.value, g.target);
}

export function enrolmentParts(input: EnrolmentInput): Part[] {
  const org = input.organization;
  const producers = input.producers ?? 0;
  const accounts = input.accounts ?? 0;
  const p = input.parcels;
  const team = (input.agents ?? 0) > 0;
  const profile = Boolean(
    org?.hasZone && org.targetMembers && org.targetHectares,
  );
  return [
    {
      key: "cooperative",
      title: "La coopérative",
      done: profile && team,
      gauges: [
        {
          label: "Fiche complète",
          value: profile ? 1 : 0,
          target: 1,
          hint: profile
            ? "Zone et objectifs fixés"
            : "Zone ou objectifs à fixer par PEST AI",
        },
        {
          label: "Équipe terrain",
          value: input.agents ?? 0,
          target: null,
          hint: team
            ? `${input.agents} agent${(input.agents ?? 0) > 1 ? "s" : ""} affecté${(input.agents ?? 0) > 1 ? "s" : ""}`
            : "Aucun agent affecté",
        },
      ],
    },
    {
      key: "producers",
      title: "Les producteurs",
      done:
        Boolean(org?.targetMembers) &&
        producers >= (org?.targetMembers ?? Infinity),
      href: input.rosterHref ?? "/producteurs",
      gauges: [
        {
          label: "Enregistrés",
          value: producers,
          target: org?.targetMembers ?? null,
        },
        {
          label: "Comptes ouverts",
          value: accounts,
          target: producers || null,
          hint: producers
            ? `${accounts} sur ${producers} enregistrés`
            : undefined,
        },
        ...(input.roster ? [rosterGauge(input.roster)] : []),
      ],
    },
    {
      key: "parcels",
      title: "Les parcelles",
      done:
        Boolean(p && org?.targetHectares) &&
        (p?.areaHa ?? 0) >= (org?.targetHectares ?? Infinity),
      href: "/parcelles",
      gauges: [
        {
          label: "Contours collectés",
          value: p?.count ?? 0,
          target: null,
          hint: p?.toReview ? `${p.toReview} à vérifier` : undefined,
        },
        {
          label: "AgroID validés",
          value: p?.active ?? 0,
          target: p?.count || null,
        },
        {
          label: "Surface couverte",
          value: Math.round((p?.areaHa ?? 0) * 10) / 10,
          target: org?.targetHectares ?? null,
          unit: "ha",
        },
      ],
    },
  ];
}

/** Tout ce que la frise et « Ce qu'il faut faire maintenant » affichent, en un seul calcul. */
export function timeline(
  steps: JourneyStep[],
  journal: StageEntry[],
  enrolment: EnrolmentInput,
) {
  const timed = withTiming(steps, journal);
  const current = currentStage(journal);
  const focus =
    (current ? timed.find((s) => s.key === current.stage) : null) ??
    timed.find((s) => s.state === "blocked") ??
    timed.find((s) => s.state === "current") ??
    null;
  return {
    steps: timed,
    focus,
    current,
    next: nextStage(journal),
    journalStarted: journal.some((e) => e.started_on),
    /** Lot 24I : étapes déjà commencées, dont on peut corriger les dates. */
    started: journal.filter((e) => e.started_on),
    parts: enrolmentParts(enrolment),
  };
}

/** Lot 24J : ré-enrôlés sur les participants de la campagne d'avant, et le détail. */
function rosterGauge(r: NonNullable<EnrolmentInput["roster"]>): Gauge {
  const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
  return {
    label: "Ré-enrôlés",
    value: r.returning,
    target: r.previous || null,
    hint:
      [
        r.new ? `${r.new} ${plural(r.new, "nouveau", "nouveaux")}` : "",
        r.left
          ? `${r.left} ${plural(r.left, "ne continue pas", "ne continuent pas")}`
          : "",
        r.pending ? `${r.pending} à confirmer` : "",
      ]
        .filter(Boolean)
        .join(", ") || undefined,
  };
}
