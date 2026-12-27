import { ARTICLES, NEWS } from "./resources";
import { EN_PAGES, enPath } from "@/i18n";

/** Pages publiques du site, pour le plan du site (sitemap.xml). */
export const STATIC_PAGES = [
  "/",
  "/produit",
  "/cooperatives",
  "/agro-industriels",
  "/ong",
  "/institutions",
  "/finance",
  "/partenaires/fournisseurs",
  "/offres",
  "/ressources",
  "/about",
  "/contact",
  "/mentions-legales",
  "/confidentialite",
  "/conditions",
] as const;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** `extra` : adresses des ressources publiées depuis la console (lot Ressources). */
export function sitemapUrls(extra: string[] = []): string[] {
  return [
    ...new Set([
      ...STATIC_PAGES,
      ...STATIC_PAGES.filter((p) => EN_PAGES.has(p)).map(enPath),
      ...ARTICLES.map((a) => `/ressources/blog/${a.slug}`),
      ...NEWS.map((n) => `/ressources/actualites/${n.slug}`),
      ...extra,
    ]),
  ];
}

export function buildSitemap(siteUrl: string, extra: string[] = []): string {
  const urls = sitemapUrls(extra)
    .map((path) => `  <url><loc>${escape(siteUrl + (path === "/" ? "/" : path))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
