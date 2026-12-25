import { afterEach, describe, expect, it, vi } from "vitest";
import { ARTICLES, fetchAllArticles, fetchAllNews, fetchArticleBySlug } from "@/content/resources";

const remote = (over: Record<string, unknown> = {}) => ({
  kind: "blog",
  slug: "nouvel-article",
  title: "Un article de la console",
  category: "Intelligence géospatiale",
  author: "Équipe éditoriale PEST AI",
  excerpt: "Résumé",
  intro: "Chapô",
  sections: [{ id: "a", heading: "A", paragraphs: ["Texte"] }],
  sources: [],
  cover_choice: "valley",
  has_cover_image: false,
  cover_version: "1",
  cover_alt: "Vallée",
  related_slug: "",
  published_at: "2026-12-20T09:00:00Z",
  ...over,
});

function mockFetch(body: unknown, ok = true) {
  const fn = vi.fn(async () => ({ ok, json: async () => body }) as Response);
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("ressources publiées depuis la console", () => {
  it("ajoute les articles de la console et remplace un article fondateur de même adresse", async () => {
    const founder = ARTICLES[0]!;
    const fn = mockFetch([
      remote(),
      remote({
        slug: founder.slug,
        title: "Version modifiée",
        published_at: "2026-11-18T09:00:00Z",
      }),
      { kind: "blog", slug: "../x", title: "invalide" },
    ]);
    const list = await fetchAllArticles();
    expect(fn).toHaveBeenCalledWith("/api/ressources?kind=blog", expect.anything());
    expect(list[0]!.slug).toBe("nouvel-article");
    expect(list.filter((a) => a.slug === founder.slug)).toHaveLength(1);
    expect(list.find((a) => a.slug === founder.slug)!.title).toBe("Version modifiée");
    expect(list).toHaveLength(ARTICLES.length + 1);
  });

  it("garde les articles fondateurs si l'API ne répond pas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("hors ligne"))),
    );
    expect((await fetchAllArticles()).map((a) => a.slug)).toEqual(
      [...ARTICLES].sort((a, b) => b.date.localeCompare(a.date)).map((a) => a.slug),
    );
    expect(await fetchArticleBySlug(ARTICLES[0]!.slug)).toBeDefined();
  });

  it("prend la couverture importée sur le site, sinon la photo choisie", async () => {
    mockFetch([
      remote({ kind: "news", category: "Terrain", has_cover_image: true, cover_version: "7" }),
    ]);
    const [item] = await fetchAllNews();
    expect(item!.cover).toBe("/api/couverture-ressource?slug=nouvel-article&v=7");
    expect(item!.provisional).toBe(false);
    expect(item!.context).toBe("Chapô");
  });
});
