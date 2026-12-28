import type { LinkProps } from "@tanstack/react-router";
import { useRouterState } from "@tanstack/react-router";

/**
 * Deux langues : le français (par défaut, adresses sans préfixe) et l'anglais (adresses /en/...).
 *
 * - La langue se déduit de l'adresse : c'est ce que Google recommande (une adresse par langue).
 * - Un texte se traduit sur place : `tr("Bonjour", "Hello")`, ou `bi(...)` pour les listes
 *   déclarées hors des composants, lues ensuite avec `t(...)`.
 * - Une page n'a une version anglaise que si son chemin est dans `EN_PAGES`. Les liens vers une
 *   page sans version anglaise restent en français, et le bouton FR | EN ne s'affiche pas.
 */

export type Locale = "fr" | "en";
export type Tx = string | { fr: string; en: string };

export const bi = (fr: string, en: string): Tx => ({ fr, en });

/** Pages françaises qui ont une version anglaise (chemin sans /en). */
export const EN_PAGES: ReadonlySet<string> = new Set([
  "/",
  "/cooperatives",
  "/agro-industriels",
  "/ong",
  "/institutions",
  "/finance",
  "/produit",
  "/about",
  "/offres",
  "/contact",
  "/partenaires/fournisseurs",
  "/partenaires/fournisseurs/candidature",
]);

type To = LinkProps["to"];

export function localeOf(pathname: string): Locale {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "fr";
}

/** Chemin français d'une adresse, avec ou sans /en. */
export function basePath(pathname: string): string {
  if (pathname === "/en" || pathname === "/en/") return "/";
  return pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
}

export const hasEnglish = (path: string) => EN_PAGES.has(basePath(path));

export function enPath(path: string): string {
  const base = basePath(path);
  return base === "/" ? "/en" : `/en${base}`;
}

/** Adresse d'une page dans la langue voulue (le français si la page n'est pas traduite). */
export function localize(path: string, locale: Locale): string {
  if (locale === "fr") return path;
  const m = /^([^?#]*)(.*)$/.exec(path);
  const pathname = m?.[1] || "/";
  const rest = m?.[2] ?? "";
  return hasEnglish(pathname) ? enPath(pathname) + rest : path;
}

/** L'adresse de la même page dans l'autre langue, ou null si elle n'existe pas. */
export function counterpart(pathname: string): string | null {
  if (localeOf(pathname) === "en") return basePath(pathname);
  return hasEnglish(pathname) ? enPath(pathname) : null;
}

export const pick = (x: Tx, locale: Locale) => (typeof x === "string" ? x : x[locale]);

export function useLocale(): Locale {
  return useRouterState({ select: (s) => localeOf(s.location.pathname) });
}

export function useI18n() {
  const locale = useLocale();
  return {
    locale,
    /** Texte dans la langue de la page. */
    tr: (fr: string, en: string) => (locale === "en" ? en : fr),
    /** Lit un texte déclaré avec `bi(...)`. */
    t: (x: Tx) => pick(x, locale),
    /** Chemin d'une page interne dans la langue de la page (pour `<Link to>` ou `href`). */
    lp: (path: string) => localize(path, locale) as To & string,
  };
}

/**
 * Traduction par table, pour les composants riches en petites étiquettes : `L("Texte")` rend
 * l'anglais de la table sur une page anglaise, et le texte tel quel sinon (ou s'il manque).
 */
export function useDict(dict: Record<string, string>) {
  const locale = useLocale();
  return (s: string | undefined) => {
    const v = s ?? "";
    return locale === "en" ? (dict[v] ?? v) : v;
  };
}
