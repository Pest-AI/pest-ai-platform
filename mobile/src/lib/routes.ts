/** Routes des actions principales de l'agent, partagées par la barre du bas, le rail et les écrans. */

/** Bouton central « Enrôler » (téléphone) et bouton du rail (tablette, ordinateur). */
export const ENROL_ROUTE = "/parcelles/nouvelle";

/** Une visite part toujours d'une parcelle : sans parcelle, on renvoie vers la liste des parcelles. */
export const VISIT_START_ROUTE = "/parcelles";

/** Lien vers une nouvelle visite : la parcelle est obligatoire. */
export function visitRoute(parcelle?: string | null) {
  return parcelle
    ? { pathname: "/visites/nouvelle" as const, params: { parcelle } }
    : VISIT_START_ROUTE;
}
