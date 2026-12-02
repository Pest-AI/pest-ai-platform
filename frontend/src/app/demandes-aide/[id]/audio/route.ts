/**
 * GET /demandes-aide/{id}/audio : message vocal d'une demande d'aide (lot 8).
 * Relu avec la session de la personne connectée ; l'API revérifie l'espace et les droits.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id))
    return NextResponse.json(
      { detail: "Message introuvable." },
      { status: 404 },
    );
  const workspace = await currentWorkspace();
  if (!workspace)
    return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/help-requests/{id}/audio/",
    {
      params: { header: { "X-Workspace": workspace }, path: { id } },
      parseAs: "arrayBuffer",
    },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Message introuvable." },
      { status: response.status || 502 },
    );
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "audio/webm",
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
