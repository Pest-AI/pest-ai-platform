import { createFileRoute } from "@tanstack/react-router";
import { apiBase } from "@/lib/remote-resources";

const SLUG = /^[a-z0-9-]{1,120}$/;
const TYPES = /^image\/(jpeg|png|webp)$/;

/** Couverture importée d'une ressource publiée (lot Ressources), servie depuis le site. */
export const Route = createFileRoute("/api/couverture-ressource")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const base = apiBase();
        const slug = new URL(request.url).searchParams.get("slug") ?? "";
        if (!base || !SLUG.test(slug)) return new Response(null, { status: 404 });
        try {
          const res = await fetch(`${base}/api/v1/public/resources/${slug}/cover/`, {
            signal: AbortSignal.timeout(10000),
          });
          const type = res.headers.get("content-type") ?? "";
          if (!res.ok || !TYPES.test(type)) return new Response(null, { status: 404 });
          return new Response(await res.arrayBuffer(), {
            headers: {
              "Content-Type": type,
              "Cache-Control": "public, max-age=3600, s-maxage=86400",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch {
          return new Response(null, { status: 502 });
        }
      },
    },
  },
});
