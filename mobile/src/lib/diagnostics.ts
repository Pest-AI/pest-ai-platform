/** Diagnostics dans l'app terrain (lot 2) : libellés et états lisibles par l'agent. */

export const PLANT_PARTS = [
  ["leaf", "Feuille"],
  ["stem", "Tige, collet"],
  ["fruit", "Fruit, épi, bulbe"],
  ["root", "Racine"],
  ["flower", "Fleur"],
  ["whole", "Plante entière"],
  ["unknown", "Je ne sais pas"],
] as const;

export function plantPartLabel(value: string): string {
  return PLANT_PARTS.find(([v]) => v === value)?.[1] ?? "Partie non précisée";
}

export type DiagnosticTone = "success" | "warning" | "neutral";

/** État d'une demande pour l'agent : ce qu'il doit regarder ou faire. */
export function diagnosticState(d: {
  status: string;
  crop_check?: { status: string } | null;
  provisional?: unknown;
}): {
  label: string;
  tone: DiagnosticTone;
  action: boolean;
} {
  if (d.status === "validated")
    return { label: "Réponse de l'agronome", tone: "success", action: false };
  if (d.status === "rejected")
    return { label: "Close sans diagnostic", tone: "neutral", action: false };
  if (d.crop_check?.status === "mismatch")
    return { label: "Culture à confirmer", tone: "warning", action: true };
  if (d.provisional)
    return { label: "Premiers conseils", tone: "warning", action: false };
  if (d.status === "queued" || d.status === "analysing")
    return { label: "Analyse en cours", tone: "neutral", action: false };
  return { label: "Chez l'agronome", tone: "neutral", action: false };
}
