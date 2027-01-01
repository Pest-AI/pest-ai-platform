/** Espace du producteur (lot 7) : conseils, voix, contacts, demandes d'aide. */

import type { components } from "./schema";

export type AdviceList = components["schemas"]["AdviceList"];
export type AdviceItem = AdviceList["items"][number];
export type ContactOrg = components["schemas"]["ContactOrg"];
export type HelpRequest = components["schemas"]["Help"];
export type Lang = "fr" | "wo";

export const HELP_TOPICS: { code: string; fr: string; wo: string }[] = [
  { code: "plant", fr: "Plante malade, insectes", wo: "Mbay mi dafa feebar" },
  { code: "water", fr: "Eau, irrigation", wo: "Ndox" },
  { code: "inputs", fr: "Semences, engrais", wo: "Jiwu, angare" },
  { code: "harvest", fr: "Récolte, vente", wo: "Ngóob, jaay" },
  { code: "other", fr: "Autre question", wo: "Beneen laaj" },
];

/** Textes de l'écran dans la langue choisie (wolof : brouillon à relire, comme les conseils). */
const FR = {
  title: "Mes conseils du jour",
  intro: "Fary vous lit vos conseils. Touchez « Écouter ».",
  listen: "Écouter",
  stop: "Arrêter",
  preparing: "La voix se prépare…",
  empty: "Pas encore de conseil : votre agent doit enregistrer votre culture.",
  help: "Besoin d'aide ?",
  call: "Appeler",
};

export const UI: Record<Lang, typeof FR> = {
  fr: FR,
  wo: {
    title: "Sama digle yu tey",
    intro: "Fary mooy jàng say digle. Bësal « Déglu ».",
    listen: "Déglu",
    stop: "Taxawal",
    preparing: "Baat bi ngi waaj…",
    empty: "Amul digle ba tey : sa ajaa war na bind sa mbay.",
    help: "Soxla nga ndimbal ?",
    call: "Woo",
  },
};

export function telLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function whatsappLink(phone: string, text = ""): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Libellé d'un sujet ; un code inconnu de l'app prend le libellé du serveur, sinon « Autre question ». */
export function topicLabel(code: string, lang: Lang, fallback?: string | null): string {
  const t = HELP_TOPICS.find((x) => x.code === code);
  if (t) return t[lang];
  return fallback || (HELP_TOPICS.find((x) => x.code === "other")?.[lang] ?? code);
}

/** Conseils urgents d'abord, puis l'ordre du serveur ; regroupés par parcelle pour l'affichage. */
export function groupByParcel(
  items: AdviceItem[],
): { parcel: string; items: AdviceItem[] }[] {
  const out: { parcel: string; items: AdviceItem[] }[] = [];
  for (const item of items) {
    const name = item.parcel.local_name || item.parcel.agroid;
    const group = out.find((g) => g.parcel === name);
    if (group) group.items.push(item);
    else out.push({ parcel: name, items: [item] });
  }
  return out;
}

/**
 * Adresse de l'app terrain de l'environnement en cours : le code d'activation n'existe que dans
 * la base de cet environnement (staging ou production).
 */
export function terrainOrigin(current?: string): string {
  const here = current ?? (typeof globalThis.location !== "undefined" ? globalThis.location.origin : "");
  if (/^https:\/\/terrain(-staging)?\.pestai\.africa$/.test(here) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(here)) return here;
  return "https://terrain.pestai.africa";
}

/** Message d'activation : lien direct vers l'activation, numéro prérempli. */
export function activationMessage(
  firstName: string,
  phone: string,
  code: string,
  origin = terrainOrigin(),
): string {
  const link = `${origin}/activer?tel=${encodeURIComponent(phone)}`;
  return (
    `Bonjour ${firstName}, votre compte PEST AI est prêt : conseils pour vos cultures, ` +
    `lecture en wolof et contact de votre agent. Ouvrez ${link} et saisissez le code ${code} (valable 7 jours).`
  );
}
