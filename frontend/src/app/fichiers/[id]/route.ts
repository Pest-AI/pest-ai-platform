/**
 * GET /fichiers/{id} : photo ou document d'une parcelle, d'une visite ou d'un producteur.
 *
 * Les fichiers ne sont jamais publics : le Web OS les relit avec la session de la personne
 * connectée (route hors /api/ pour profiter du renouvellement de session du proxy). L'API
 * revérifie l'espace et les droits sur l'objet rattaché.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ detail: "Fichier introuvable." }, { status: 404 });
  const workspace = await currentWorkspace();
  if (!workspace) return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/files/{id}/content/", {
    params: { header: { "X-Workspace": workspace }, path: { id } },
    parseAs: "arrayBuffer",
  });
  if (!data) return NextResponse.json({ detail: "Fichier introuvable." }, { status: response.status || 502 });
  const type = response.headers.get("Content-Type") ?? "application/octet-stream";
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": response.headers.get("Content-Disposition") ?? "inline",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
