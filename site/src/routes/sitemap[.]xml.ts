import { createFileRoute } from "@tanstack/react-router";
import { buildSitemap } from "@/content/sitemap";
import { SITE_URL } from "@/lib/site";

/** Plan du site pour les moteurs de recherche, construit à partir des pages et des articles. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildSitemap(SITE_URL), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        }),
    },
  },
});
