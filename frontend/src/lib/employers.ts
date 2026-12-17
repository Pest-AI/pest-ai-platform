/** Lot 21B : qui emploie un agent ou un agronome (PEST AI ou la coopérative). */
export const EMPLOYERS = {
  pest_ai: "PEST AI",
  cooperative: "Coopérative",
} as const;

export function employerLabel(code: string | undefined | null) {
  return EMPLOYERS[code as keyof typeof EMPLOYERS] ?? "Non précisé";
}
