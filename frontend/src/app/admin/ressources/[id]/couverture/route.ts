/**
 * GET /admin/ressources/{id}/couverture : couverture importée, pour l'aperçu de la console
 * (lot Ressources). Relue avec la session de la personne connectée.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ detail: "Introuvable." }, { status: 404 });
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/editorial/resources/{id}/cover/", {
    params: { path: { id } },
    parseAs: "arrayBuffer",
  });
  if (!data) return NextResponse.json({ detail: "Introuvable." }, { status: response.status || 502 });
  const type = response.headers.get("Content-Type") ?? "";
  if (!/^image\/(jpeg|png|webp)$/.test(type))
    return NextResponse.json({ detail: "Introuvable." }, { status: 404 });
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
