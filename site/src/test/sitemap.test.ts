import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { STATIC_PAGES, buildSitemap, sitemapUrls } from "@/content/sitemap";
import { ARTICLES } from "@/content/resources";
import { EN_PAGES, enPath } from "@/i18n";

describe("plan du site", () => {
  it("liste chaque page publique et chaque article", () => {
    const urls = sitemapUrls();
    for (const a of ARTICLES) expect(urls).toContain(`/ressources/blog/${a.slug}`);
    expect(urls).toContain("/finance");
    expect(urls).toContain("/mentions-legales");
  });

  it("n'oublie aucune page de premier niveau", () => {
    const dir = join(__dirname, "..", "routes");
    const ignored = new Set(["__root", "index", "solutions", "sitemap[.]xml", "api", "en"]);
    const top = readdirSync(dir)
      .map((f) => f.replace(/\.tsx?$/, ""))
      .filter((f) => !f.includes(".") && !f.startsWith("$") && !ignored.has(f));
    for (const page of top) expect(STATIC_PAGES).toContain(`/${page}`);
  });

  it("liste chaque page anglaise, et chaque page anglaise existe en français", () => {
    const urls = sitemapUrls();
    const dir = join(__dirname, "..", "routes", "en");
    const files = readdirSync(dir).map((f) => f.replace(/\.tsx?$/, ""));
    for (const f of files) {
      const base = f === "index" ? "/" : `/${f.replace(/\.index$/, "").replace(/\./g, "/")}`;
      expect(EN_PAGES.has(base)).toBe(true);
      // Le formulaire de candidature n'est pas indexé : il n'est pas dans le plan du site.
      if (base.endsWith("/candidature")) continue;
      expect(STATIC_PAGES as readonly string[]).toContain(base);
      expect(urls).toContain(enPath(base));
    }
    expect(files.length).toBe(EN_PAGES.size);
  });

  it("produit un XML valide avec l'adresse du site", () => {
    const xml = buildSitemap("https://pestai.africa");
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain("<loc>https://pestai.africa/</loc>");
    expect(xml).toContain("<loc>https://pestai.africa/finance</loc>");
  });
});
