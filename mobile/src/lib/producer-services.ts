/**
 * Services du producteur (décisions du 01/01/2027) : le diagnostic photo s'ouvre autour des
 * étapes « à surveiller » de son itinéraire ; fermé, il reste visible, grisé avec la date
 * d'ouverture, et renvoie vers son agent. « Mes services » de l'accueil montre ce qui compte
 * maintenant : travaux de la semaine, aide, diagnostic, récolte à l'approche de la récolte.
 */
import type { Eligibility } from "@/lib/eligibility";
import type { Pack } from "@/lib/itinerary";

export type DiagnosticState = {
  open: boolean;
  /** Ligne courte sous le titre : restant, date d'ouverture ou raison. */
  hint: string;
  opensOn: string | null;
  step: string;
};

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export function shortDate(iso: string): string {
  const [, m = 1, d = 1] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function diagnosticState(e: Eligibility | null): DiagnosticState {
  const rows = e?.parcels ?? [];
  const open = rows.find((r) => r.allowed);
  if (!e || open) {
    return { open: true, hint: "Une photo, la réponse de l'agronome", opensOn: null, step: open?.step ?? "" };
  }
  const next = rows
    .filter((r) => r.reason === "outside_window" && r.opens_on)
    .sort((a, b) => String(a.opens_on).localeCompare(String(b.opens_on)))[0];
  if (next?.opens_on) {
    return { open: false, hint: `S'ouvre le ${shortDate(next.opens_on)}${next.step ? ` · ${next.step}` : ""}`, opensOn: next.opens_on, step: next.step };
  }
  if (rows.some((r) => r.reason === "limit")) return { open: false, hint: "Limite du mois atteinte", opensOn: null, step: "" };
  if (rows.some((r) => r.reason === "not_started")) return { open: false, hint: "Quand votre culture sera semée", opensOn: null, step: "" };
  if (rows.some((r) => r.reason === "outside_window")) return { open: false, hint: "Fermé pour cette culture", opensOn: null, step: "" };
  return { open: false, hint: "Avec une culture en cours", opensOn: null, step: "" };
}

const DAY = 86_400_000;
const toDay = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
};

/** Une récolte commence dans 30 jours ou moins, ou est en cours. */
export function harvestSoon(pack: Pack | null, today: string): boolean {
  const t = toDay(today);
  return (pack?.cycles ?? []).some((c) => {
    if (!c.harvest_from) return false;
    const from = toDay(c.harvest_from);
    const to = c.harvest_to ? toDay(c.harvest_to) : from + 30;
    return from - 30 <= t && t <= to + 15;
  });
}

export type HomeService = "travaux" | "aide" | "diag" | "recolte";

/** Tuiles de « Mes services » sur l'accueil, dans l'ordre : ce qui compte maintenant. */
export function homeServices(opts: { diag: DiagnosticState; tasks: number; harvest: boolean }): HomeService[] {
  const out: HomeService[] = [];
  // Diagnostic ouvert : en premier, en or. Fermé : après les travaux et l'aide, grisé.
  if (opts.diag.open) out.push("diag");
  out.push("travaux", "aide");
  if (!opts.diag.open) out.push("diag");
  if (opts.harvest) out.push("recolte");
  return out;
}
