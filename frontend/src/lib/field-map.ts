/**
 * Carte de la coopérative (lot 23B) : avancement de chaque parcelle pendant la campagne.
 *
 * Calculé côté Web OS à partir de deux routes existantes, sans changement de l'API :
 * le suivi des itinéraires (`/itineraries/follow-up/`, cycles prévus ou en cours) et les
 * diagnostics de l'espace encore ouverts. Une parcelle sans cycle dans la campagne est
 * « sans cycle ».
 */

export type FollowState = "diagnostic" | "late" | "on_track" | "no_cycle";

export type FollowInfo = {
  state: FollowState;
  crop: string;
  stage: string;
  operator: string;
  /** Étapes de l'itinéraire : faites (ou sautées) et total. */
  done: number;
  total: number;
  late: number;
  next: { title: string; due: string | null; state: string } | null;
  /** Retards du calendrier (semis, récolte), libellés prêts à afficher. */
  delays: string[];
  openDiagnostics: number;
};

/** Ordre d'affichage de la légende ; couleurs de la maquette (or réservé à ce qui demande une action). */
export const FOLLOW_STATES: Record<
  FollowState,
  { label: string; color: string }
> = {
  on_track: { label: "À jour", color: "#3a9442" },
  late: { label: "Étape en retard", color: "#e8aa17" },
  diagnostic: { label: "Diagnostic ouvert", color: "#dc2626" },
  no_cycle: { label: "Sans cycle", color: "#9aa7a0" },
};

export const OPEN_DIAGNOSTIC = new Set(["queued", "analysing", "to_review"]);

type Row = {
  parcel: { id: string };
  crop: string;
  stage: string;
  operator: string;
  counts: {
    total: number;
    done: number;
    skipped: number;
    late: number;
    key_late: number;
  };
  next_step: { title: string; due: string | null; state: string } | null;
  delays: { severity: string; label: string }[];
};

/**
 * Avancement par parcelle. Une parcelle à plusieurs cycles garde le plus préoccupant
 * (diagnostic, puis retard, puis à jour).
 */
export function followByParcel(
  rows: Row[],
  openDiagnostics: Record<string, number>,
): Record<string, FollowInfo> {
  const rank: Record<FollowState, number> = {
    diagnostic: 3,
    late: 2,
    on_track: 1,
    no_cycle: 0,
  };
  const out: Record<string, FollowInfo> = {};
  for (const row of rows) {
    const id = row.parcel.id;
    const diags = openDiagnostics[id] ?? 0;
    const delays = row.delays
      .filter((d) => d.severity !== "info")
      .map((d) => d.label);
    const state: FollowState = diags
      ? "diagnostic"
      : row.counts.late || delays.length
        ? "late"
        : "on_track";
    const info: FollowInfo = {
      state,
      crop: row.crop,
      stage: row.stage,
      operator: row.operator,
      done: row.counts.done + row.counts.skipped,
      total: row.counts.total,
      late: row.counts.late,
      next: row.next_step,
      delays,
      openDiagnostics: diags,
    };
    const previous = out[id];
    if (!previous || rank[state] > rank[previous.state]) out[id] = info;
  }
  // Diagnostic ouvert sur une parcelle sans cycle en cours.
  for (const [id, n] of Object.entries(openDiagnostics)) {
    if (!out[id] && n) {
      out[id] = {
        state: "diagnostic",
        crop: "",
        stage: "",
        operator: "",
        done: 0,
        total: 0,
        late: 0,
        next: null,
        delays: [],
        openDiagnostics: n,
      };
    }
  }
  return out;
}

/** Nombre de parcelles par état, pour la légende (les parcelles sans cycle ne sont pas comptées ici). */
export function countStates(
  follow: Record<string, FollowInfo>,
): Record<FollowState, number> {
  const counts: Record<FollowState, number> = {
    diagnostic: 0,
    late: 0,
    on_track: 0,
    no_cycle: 0,
  };
  for (const info of Object.values(follow)) counts[info.state] += 1;
  return counts;
}

/** Couleurs des spéculations sur la carte (couche « Cultures »), dans l'ordre d'apparition. */
const CROP_PALETTE = [
  "#7c3aed",
  "#e11d48",
  "#0284c7",
  "#ea580c",
  "#16a34a",
  "#ca8a04",
  "#db2777",
  "#0d9488",
];
export const NO_CROP_COLOR = "#9aa7a0";

/** Une couleur par culture présente dans la campagne (triées par nom, pour rester stables). */
export function cropColors(
  follow: Record<string, FollowInfo>,
): Record<string, string> {
  const crops = [
    ...new Set(
      Object.values(follow)
        .map((f) => f.crop)
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "fr"));
  return paletteFor(crops);
}

/** Couleur de chaque culture, dans l'ordre donné (carte du réseau, lot 24D). */
export function paletteFor(crops: string[]): Record<string, string> {
  return Object.fromEntries(
    crops.map((crop, i) => [
      crop,
      CROP_PALETTE[i % CROP_PALETTE.length] as string,
    ]),
  );
}
