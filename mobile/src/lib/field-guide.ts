/**
 * Aide de terrain hors ligne (lot 2b) : à partir des fiches gardées sur le téléphone, propose
 * les problèmes connus qui correspondent à ce que l'agent a vu. Ce n'est pas un diagnostic :
 * la demande part à l'agronome, dont la réponse fait foi. Aucun produit ici.
 */
import type { components } from "./schema";

export type FieldGuide = components["schemas"]["FieldGuide"];
type Issue = FieldGuide["crops"][number]["issues"][number];

export type Suggestion = {
  code: string;
  name: string;
  nameWo: string;
  type: string;
  signs: string;
  distinguishing: string;
  advice: string;
  /** Symptômes cochés retrouvés dans la fiche. */
  matched: string[];
  atRisk: boolean;
  score: number;
};

const PART_TEXT: Record<string, string> = {
  leaf: "leaf",
  stem: "stem",
  fruit: "fruit",
  flower: "fruit",
  root: "root",
  whole: "whole",
};

/** Minuscules, sans accents : « Flétrissement » → « fletrissement ». */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Zone de la parcelle d'après son centre (zones testées dans l'ordre, comme sur le serveur). */
export function zoneOf(
  guide: FieldGuide,
  point: [number, number] | null | undefined,
): string | null {
  if (!point) return null;
  const [x, y] = point;
  const zone = guide.zones.find(
    ({ bbox: [x0, y0, x1, y1] }) =>
      x0 !== undefined &&
      y0 !== undefined &&
      x1 !== undefined &&
      y1 !== undefined &&
      x >= x0 &&
      x <= x1 &&
      y >= y0 &&
      y <= y1,
  );
  return zone?.code ?? null;
}

/**
 * Jusqu'à `limit` problèmes, les plus probables d'abord. Il faut au moins un symptôme coché
 * retrouvé dans la fiche : sans cela, rien n'est proposé (mieux vaut se taire que se tromper).
 */
export function suggest(
  guide: FieldGuide,
  input: {
    crop: string;
    zone?: string | null;
    month: number;
    part: string;
    symptoms: string[];
  },
  limit = 3,
): Suggestion[] {
  const crop = guide.crops.find((c) => c.code === input.crop);
  if (!crop || !input.symptoms.length) return [];
  const keywords = new Map(
    guide.symptoms.map((s) => [
      s.code,
      { label: s.label, words: s.keywords.map(normalize) },
    ]),
  );
  const partKey = PART_TEXT[input.part];
  const rows: Suggestion[] = [];
  for (const issue of crop.issues as Issue[]) {
    const context = input.zone ? issue.zones[input.zone] : undefined;
    if (context?.presence === "absent") continue;
    const texts = issue.symptoms as Record<string, string>;
    const all = normalize(
      Object.values(texts).join(" ") +
        " " +
        issue.name +
        " " +
        issue.distinguishing,
    );
    const matched = input.symptoms.filter((code) =>
      keywords.get(code)?.words.some((w) => all.includes(w)),
    );
    if (!matched.length) continue;
    const onPart = partKey ? Boolean(texts[partKey]) : false;
    const atRisk = Boolean(context?.risk_months?.includes(input.month));
    const score =
      matched.length * 3 +
      (onPart ? 2 : 0) +
      (atRisk ? 1 : 0) +
      (context?.importance === "high" ? 1 : 0) +
      (issue.validated ? 0.5 : 0);
    rows.push({
      code: issue.code,
      name: issue.name,
      nameWo: issue.name_wo,
      type: issue.issue_type,
      signs: (partKey && texts[partKey]) || Object.values(texts)[0] || "",
      distinguishing: issue.distinguishing,
      advice: issue.advice,
      matched: matched.map((c) => keywords.get(c)?.label ?? c),
      atRisk,
      score,
    });
  }
  return rows
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "fr"))
    .slice(0, limit);
}
