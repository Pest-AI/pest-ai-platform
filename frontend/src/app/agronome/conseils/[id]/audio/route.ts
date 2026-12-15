/**
 * GET /agronome/conseils/{id}/audio : réécouter un conseil vocal envoyé (lot 25E).
 * Relu avec la session de l'agronome ; l'API vérifie que c'est le sien.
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
      { detail: "Message introuvable." },
      { status: 404 },
    );
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/agronomist/advice/{id}/audio/",
    { params: { path: { id } }, parseAs: "arrayBuffer" },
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
