import { createFileRoute } from "@tanstack/react-router";
import { buildSitemap } from "@/content/sitemap";
import { fetchRemoteList } from "@/lib/remote-resources";
import { SITE_URL } from "@/lib/site";

/** Plan du site pour les moteurs de recherche, construit à partir des pages et des articles. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const [blog, news] = await Promise.all([fetchRemoteList("blog"), fetchRemoteList("news")]);
        const extra = [
          ...(blog ?? []).map((r) => `/ressources/blog/${r.slug}`),
          ...(news ?? []).map((r) => `/ressources/actualites/${r.slug}`),
        ];
        return new Response(buildSitemap(SITE_URL, extra), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
