/**
 * GET /diagnostics/{id}/discussion/{message}/audio : écouter une note vocale de la discussion
 * (lot 38). Relu avec la session de l'agronome ; l'API vérifie son périmètre.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; message: string }> },
) {
  const { id, message } = await params;
  if (!UUID.test(id) || !UUID.test(message))
    return NextResponse.json({ detail: "Note introuvable." }, { status: 404 });
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/diagnostic-reviews/{id}/discussion/{message_id}/audio/",
    { params: { path: { id, message_id: message } }, parseAs: "arrayBuffer" },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Note introuvable." },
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
