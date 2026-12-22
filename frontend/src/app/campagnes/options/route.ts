/**
 * GET /campagnes/options?year=… : campagnes types de PEST AI et calendrier cultural de la zone de
 * la coopérative, pour la fenêtre « Nouvelle campagne » (lot 24H). Route du Web OS (hors /api/).
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

export async function GET(request: Request) {
  const workspace = await currentWorkspace();
  if (!workspace)
    return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  const year = Number(new URL(request.url).searchParams.get("year"));
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/campaigns/options/", {
    params: {
      header: { "X-Workspace": workspace },
      query: Number.isInteger(year) && year > 2000 ? { year } : {},
    },
  });
  if (!data)
    return NextResponse.json(
      { detail: "Indisponible." },
      { status: response.status || 502 },
    );
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
