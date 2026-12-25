import { createFileRoute } from "@tanstack/react-router";
import { apiBase, apiPath } from "@/lib/remote-resources";

const SLUG = /^[a-z0-9-]{1,120}$/;

/** Ressources publiées dans la console PEST AI, relues pour le navigateur (lot Ressources). */
export const Route = createFileRoute("/api/ressources")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const base = apiBase();
        if (!base) return Response.json({ detail: "Non configuré." }, { status: 503 });
        const params = new URL(request.url).searchParams;
        const slug = params.get("slug") ?? "";
        const kind = params.get("kind") ?? "";
        if (slug && !SLUG.test(slug))
          return Response.json({ detail: "Introuvable." }, { status: 404 });
        if (kind && kind !== "blog" && kind !== "news")
          return Response.json({ detail: "Type inconnu." }, { status: 400 });
        try {
          const res = await fetch(`${base}${apiPath(slug ? { slug } : kind ? { kind } : {})}`, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(8000),
          });
          return new Response(await res.text(), {
            status: res.status,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": res.ok
                ? "public, max-age=60, s-maxage=60, stale-while-revalidate=300"
                : "no-store",
            },
          });
        } catch {
          return Response.json({ detail: "API injoignable." }, { status: 502 });
        }
      },
    },
  },
});
