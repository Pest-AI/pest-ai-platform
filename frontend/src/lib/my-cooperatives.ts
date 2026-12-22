/**
 * Lot 25A : cartes « Mes coopératives » de l'agronome référent (maquette validée le 15/12/2026).
 * L'API (`agronomist/organizations/`) donne l'état de chaque organisation ; ces fonctions en
 * tirent le badge, la ligne d'étape, les jauges et l'action principale.
 */
import type { components } from "@/lib/api/schema";

export type CoopCard = components["schemas"]["MyCooperative"];

export type Badge = {
  label: string;
  tone: "gold" | "warning" | "success" | "neutral";
};

export function badge(card: CoopCard): Badge {
  const overdue = card.campaign?.stage?.overdue_days ?? 0;
  switch (card.state) {
    case "yours":
      // Lot 26A : vue « Toutes » de l'agronome principal ; la préparation revient au référent.
      return card.mine
        ? { label: "À vous", tone: "gold" }
        : { label: "En préparation", tone: "warning" };
    case "late":
      return { label: `Retard ${overdue} j`, tone: "warning" };
    case "on_time":
      return { label: "Dans les temps", tone: "success" };
    case "not_started":
      return { label: "Parcours à lancer", tone: "neutral" };
    default:
      return { label: "Sans campagne", tone: "neutral" };
  }
}

/** « Étape 3 sur 7 : Enrôlement, jour 44 sur 21 ». */
export function stageLine(card: CoopCard): string {
  const c = card.campaign;
  if (!c) return "Aucune campagne en cours ni prévue";
  const s = c.stage;
  if (!s) return "Campagne créée, parcours pas encore lancé";
  const head = `Étape ${s.position} sur ${c.stage_count} : ${s.label}`;
  if (!s.elapsed_days) return head;
  return s.planned_days
    ? `${head}, jour ${s.elapsed_days} sur ${s.planned_days}`
    : `${head}, jour ${s.elapsed_days}`;
}

/** Ce que l'agronome a à faire, quand c'est à lui (étape Préparation). */
export function yourTask(card: CoopCard): string | null {
  return card.state === "yours" && card.mine
    ? "Choisir les spéculations, valider les itinéraires techniques"
    : null;
}

export type Gauge = { label: string; value: string; pct: number | null };

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function pct(value: number, target: number | null | undefined): number | null {
  if (!target || target <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

function ratio(value: string, target: number | null | undefined, unit = "") {
  return target
    ? `${value} / ${number.format(target)}${unit}`
    : `${value}${unit}`;
}

/** Jauges : ré-enrôlés (s'il y a une campagne précédente), producteurs, surface. */
export function gauges(card: CoopCard): Gauge[] {
  const out: Gauge[] = [];
  if (card.returning && card.returning.previous > 0) {
    out.push({
      label: "Ré-enrôlés",
      value: `${card.returning.returning} / ${card.returning.previous}`,
      pct: pct(card.returning.returning, card.returning.previous),
    });
  }
  out.push({
    label: "Producteurs",
    value: ratio(String(card.producers), card.target_members),
    pct: pct(card.producers, card.target_members),
  });
  const hectares = card.area_m2 / 10000;
  out.push({
    label: "Surface couverte",
    value: ratio(number.format(hectares), card.target_hectares, " ha"),
    pct: pct(hectares, card.target_hectares),
  });
  return out;
}

export type Counter = { label: string; value: number; alert: boolean };

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

export function counters(card: CoopCard): Counter[] {
  return [
    {
      label: plural(card.diagnostics_waiting, "diagnostic", "diagnostics"),
      value: card.diagnostics_waiting,
      alert: card.diagnostics_urgent > 0,
    },
    {
      label: "cycles en retard",
      value: card.late_cycles,
      alert: false,
    },
    {
      label: plural(card.help_open, "demande d'aide", "demandes d'aide"),
      value: card.help_open,
      alert: false,
    },
  ];
}

/** Bouton principal : préparer la campagne quand c'est à l'agronome, sinon ouvrir l'espace. */
export function primaryAction(card: CoopCard): {
  label: string;
  next: string;
  gold: boolean;
} {
  if (card.state === "yours" && card.mine && card.campaign) {
    return {
      label: "Préparer la campagne",
      next: `/campagnes/${card.campaign.id}`,
      gold: true,
    };
  }
  return {
    label: "Ouvrir l'espace de la coopérative",
    next: "/tableau-de-bord",
    gold: false,
  };
}

/** Sous-titre de la page : combien de coopératives, et combien attendent l'agronome. */
export function headline(cards: CoopCard[]): string {
  if (cards.length === 0)
    return "Aucune coopérative ne vous est encore confiée.";
  const n = cards.length;
  const base = `${n} ${plural(n, "coopérative suivie", "coopératives suivies")}`;
  const yours = cards.filter((c) => c.state === "yours" && c.mine).length;
  const late = cards.filter((c) => c.state === "late").length;
  const parts: string[] = [];
  if (yours)
    parts.push(`${yours} en préparation de campagne : c'est à vous d'agir`);
  if (late) parts.push(`${late} en retard`);
  return parts.length ? `${base}, dont ${parts.join(", ")}.` : `${base}.`;
}

/** Lot 26A : référent affiché dans la vue « Toutes » de l'agronome principal. */
export function leadLine(card: CoopCard): string {
  if (card.mine) return "Vous êtes le référent";
  return card.lead ? `Référent : ${card.lead}` : "Sans référent";
}
