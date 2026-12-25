/**
 * GET /admin/demandes-site/{id}/fichiers/{fileId} : document joint à une candidature
 * fournisseur (lot Site 4B). Relu avec la session de la personne connectée ; l'API le réserve
 * à la console PEST AI.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  const { id, fileId } = await params;
  if (!UUID.test(id) || !UUID.test(fileId))
    return NextResponse.json(
      { detail: "Document introuvable." },
      { status: 404 },
    );
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/platform/website-requests/{id}/files/{file_id}/",
    { params: { path: { id, file_id: fileId } }, parseAs: "arrayBuffer" },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Document introuvable." },
      { status: response.status || 502 },
    );
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type":
        response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition":
        response.headers.get("Content-Disposition") ?? "attachment",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
