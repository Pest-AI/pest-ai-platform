/**
 * GET /contrats-pdf/{id} : PDF signé d'un contrat PEST AI – coopérative (lot 21A).
 * Relu avec la session de la personne connectée ; l'API le réserve à la console PEST AI.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id))
    return NextResponse.json(
      { detail: "Contrat introuvable." },
      { status: 404 },
    );
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/platform/contracts/{id}/document/",
    {
      params: { path: { id } },
      parseAs: "arrayBuffer",
    },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Document introuvable." },
      { status: response.status || 502 },
    );
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        response.headers.get("Content-Disposition") ?? "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
