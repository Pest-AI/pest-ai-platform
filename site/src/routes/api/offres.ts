import { createFileRoute } from "@tanstack/react-router";
import { apiBase } from "@/lib/remote-resources";
import { OFFERS_API_PATH } from "@/lib/remote-offers";

/** Offres publiées dans la console PEST AI, relues pour le navigateur (lot 49). */
export const Route = createFileRoute("/api/offres")({
  server: {
    handlers: {
      GET: async () => {
        const base = apiBase();
        if (!base) return Response.json({ detail: "Non configuré." }, { status: 503 });
        try {
          const res = await fetch(`${base}${OFFERS_API_PATH}`, {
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
