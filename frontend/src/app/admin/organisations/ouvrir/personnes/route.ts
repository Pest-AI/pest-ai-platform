/**
 * GET /admin/organisations/ouvrir/personnes?q=… : recherche de personne de l'assistant (lot 24B).
 * Route du Web OS (hors /api/) ; l'API revérifie le rôle plateforme.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "")
    .trim()
    .slice(0, 60);
  if (q.length < 2) return NextResponse.json([]);
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/platform/people/", {
    params: { query: { q } },
  });
  if (!data)
    return NextResponse.json(
      { detail: "Recherche indisponible." },
      { status: response.status || 502 },
    );
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
