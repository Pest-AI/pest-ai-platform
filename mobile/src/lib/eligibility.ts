/**
 * Diagnostic demandé par le producteur (lot 9) : permis seulement sur une parcelle dont la
 * culture est en cours (semée ou repiquée), dans la limite du mois. Sinon : son agent.
 * La règle est revérifiée par le serveur ; cette copie sert à l'affichage, même hors ligne.
 */
import type { components } from "@/lib/schema";

export type Eligibility = components["schemas"]["Eligibility"];
export type EligibilityRow = components["schemas"]["EligibilityRow"];

export function ruleFor(
  e: Eligibility | null,
  parcelId: string,
): EligibilityRow | null {
  return e?.parcels.find((r) => r.parcel.id === parcelId) ?? null;
}

/** Au moins une parcelle où le producteur peut demander un diagnostic. */
export function anyAllowed(e: Eligibility | null): boolean {
  return !!e?.parcels.some((r) => r.allowed);
}

export function remainingLabel(row: EligibilityRow): string {
  return row.remaining === 1
    ? "Encore 1 diagnostic ce mois-ci"
    : `Encore ${row.remaining} diagnostics ce mois-ci`;
}
