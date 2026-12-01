/**
 * GET /diagnostics/{id}/photos/{fileId} : photo d'un diagnostic, pour l'équipe agronomique
 * PEST AI (sans espace : l'API vérifie le droit de revue et le rattachement de la photo).
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await params;
  if (!UUID.test(id) || !UUID.test(fileId)) return NextResponse.json({ detail: "Photo introuvable." }, { status: 404 });
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/diagnostic-reviews/{id}/photos/{file_id}/", {
    params: { path: { id, file_id: fileId } },
    parseAs: "arrayBuffer",
  });
  if (!data) return NextResponse.json({ detail: "Photo introuvable." }, { status: response.status || 502 });
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
