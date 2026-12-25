import { ARTICLES, NEWS } from "./resources";

/** Pages publiques du site, pour le plan du site (sitemap.xml). */
export const STATIC_PAGES = [
  "/",
  "/produit",
  "/cooperatives",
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

export function sitemapUrls(): string[] {
  return [
    ...STATIC_PAGES,
    ...ARTICLES.map((a) => `/ressources/blog/${a.slug}`),
    ...NEWS.map((n) => `/ressources/actualites/${n.slug}`),
  ];
}

export function buildSitemap(siteUrl: string): string {
  const urls = sitemapUrls()
    .map((path) => `  <url><loc>${escape(siteUrl + (path === "/" ? "/" : path))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
