/**
 * ADR-0013 : « ce que j'ai vu » après l'analyse d'un diagnostic.
 * Mêmes codes que le serveur (`FIELD_SIGNS`, `FieldExtent`). Sans icône ici, pour les tests.
 */

export const FIELD_SIGNS = [
  ["spots", "Taches sur les feuilles"],
  ["yellowing", "Jaunissement"],
  ["wilting", "Plantes flétries"],
  ["holes", "Feuilles trouées ou mangées"],
  ["insects", "Insectes visibles"],
  ["rot", "Pourriture"],
  ["stunted", "Croissance bloquée"],
  ["water", "Problème d'eau"],
] as const;

export type FieldSign = (typeof FIELD_SIGNS)[number][0];

export const FIELD_EXTENTS = [
  ["few", "Quelques plantes"],
  ["patch", "Une tache dans le champ"],
  ["large", "Une grande partie du champ"],
] as const;

export type FieldExtent = (typeof FIELD_EXTENTS)[number][0];

export type FieldReportDraft = { signs: FieldSign[]; extent: FieldExtent | ""; note: string };

/** Coche ou décoche un signe, dans l'ordre de la liste. */
export function toggleSign(signs: FieldSign[], code: FieldSign): FieldSign[] {
  const next = signs.includes(code) ? signs.filter((s) => s !== code) : [...signs, code];
  return FIELD_SIGNS.map(([c]) => c).filter((c) => next.includes(c));
}

/** Rien à envoyer tant qu'aucun signe, étendue ni note n'est donné. */
export function isEmptyReport(d: FieldReportDraft): boolean {
  return d.signs.length === 0 && !d.extent && !d.note.trim();
}

export function reportPayload(d: FieldReportDraft) {
  return { signs: d.signs, extent: d.extent, note: d.note.trim() };
}

/** Libellé court pour la file d'envoi. */
export function reportLabel(d: FieldReportDraft): string {
  const n = d.signs.length;
  const parts = [n ? `${n} signe${n > 1 ? "s" : ""}` : "", FIELD_EXTENTS.find(([c]) => c === d.extent)?.[1] ?? ""].filter(Boolean);
  return `Ce que j'ai vu${parts.length ? ` : ${parts.join(", ").toLowerCase()}` : ""}`;
}
