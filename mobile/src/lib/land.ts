/**
 * Foncier de l'enrôlement : listes de choix, brouillon et corps de l'envoi (sans interface,
 * testable seul). L'étape « Foncier » (`components/enrolment/land-step`) les affiche.
 */
export type Owner = "operator" | "other" | "unknown";
export const OWNERS: { value: Owner; label: string; personalLabel?: string }[] = [
  { value: "operator", label: "L'exploitant", personalLabel: "Moi-même" },
  { value: "other", label: "Une autre personne" },
  { value: "unknown", label: "Ne sait pas" },
];
export const TENURES = [
  ["communal_allocation", "Affectation communale"],
  ["customary_right", "Droit coutumier"],
  ["family_land", "Terre familiale"],
  ["titled_property", "Titre foncier"],
  ["lease", "Bail"],
  ["communal", "Terre communautaire"],
  ["other", "Autre"],
  ["unknown", "Inconnu"],
] as const;
export const ARRANGEMENTS = [
  ["rental", "Location"],
  ["sharecropping", "Métayage"],
  ["loan", "Prêt"],
  ["other", "Autre"],
] as const;
export const RENTS = [
  ["cash", "En argent"],
  ["harvest_share", "Part de récolte"],
  ["in_kind", "En nature"],
  ["free", "Gratuit"],
  ["unknown", "Ne sait pas"],
] as const;

export type Tenure = (typeof TENURES)[number][0];
export type Arrangement = (typeof ARRANGEMENTS)[number][0];
export type Rent = (typeof RENTS)[number][0];

export type Land = {
  owner: Owner;
  ownerName: string;
  tenure: Tenure;
  arrangement: Arrangement;
  rent: Rent | "";
  rentAmount: string;
  rentShare: string;
};

export const EMPTY_LAND: Land = { owner: "unknown", ownerName: "", tenure: "unknown", arrangement: "rental", rent: "", rentAmount: "", rentShare: "" };

/** Corps foncier de l'envoi (même règles que l'écran d'origine). */
export function landBody(land: Land, hasOperator: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (land.owner === "unknown") return body;
  body.ownership = { owner: land.owner, owner_name: land.owner === "other" ? land.ownerName.trim() : "", tenure_type: land.tenure };
  if (land.owner === "other" && hasOperator) {
    body.arrangement_type = land.arrangement;
    if (land.rent) {
      const amount = Number(land.rentAmount.replace(/\s/g, ""));
      const share = Number(land.rentShare.replace(",", "."));
      body.lease = {
        rent_type: land.rent,
        rent_amount_xof: land.rent === "cash" && land.rentAmount.trim() && Number.isFinite(amount) ? Math.round(amount) : null,
        harvest_share_percent: land.rent === "harvest_share" && land.rentShare.trim() && share > 0 && share <= 100 ? share.toFixed(2) : null,
      };
    }
  }
  return body;
}
