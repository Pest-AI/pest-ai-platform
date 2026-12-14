/**
 * GET /carte/parcelle?id=… : ce que le panneau AgroID de la carte affiche en plus des contours
 * (exploitant, commune, visites, derniers diagnostics). Lot 23B.
 *
 * Route du Web OS (hors /api/) pour profiter du renouvellement de session du proxy.
 * L'API revérifie la session, l'espace et les permissions.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(request: Request) {
  const workspace = await currentWorkspace();
  if (!workspace) return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ detail: "Parcelle invalide." }, { status: 400 });
  const api = await getApi();
  const header = { "X-Workspace": workspace };
  const [parcelResult, diagnosticsResult] = await Promise.all([
    api.GET("/api/v1/parcels/{id}/", { params: { header, path: { id } } }),
    api.GET("/api/v1/diagnostics/", { params: { header, query: { parcel: id } } }),
  ]);
  const parcel = parcelResult.data;
  if (!parcel) {
    return NextResponse.json({ detail: "Parcelle indisponible." }, { status: parcelResult.response.status || 502 });
  }
  const operator = parcel.primary_operator as { producer?: string; name?: string } | null;
  const diagnostics = (diagnosticsResult.data?.results ?? []).slice(0, 3).map((d) => ({
    id: d.id,
    status: d.status,
    status_label: d.status_label,
    crop: d.crop,
    created_at: d.created_at,
  }));
  return NextResponse.json(
    {
      id: parcel.id,
      operator: operator?.name ? { id: operator.producer ?? null, name: operator.name } : null,
      commune: parcel.commune?.name ?? "",
      visit_count: parcel.visit_count,
      last_visit_at: parcel.last_visit_at,
      diagnostics,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
