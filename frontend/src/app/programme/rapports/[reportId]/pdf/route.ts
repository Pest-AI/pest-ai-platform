/**
 * GET /programme/rapports/{rapport}/pdf?programme={id} : export PDF d'un rapport au bailleur
 * (lot 43D2), relu avec la session de la personne connectée. L'API revérifie l'organisation.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  const { reportId } = await params;
  const program = new URL(request.url).searchParams.get("programme") ?? "";
  if (!UUID.test(reportId) || !UUID.test(program))
    return NextResponse.json(
      { detail: "Rapport introuvable." },
      { status: 404 },
    );
  const workspace = await currentWorkspace();
  if (!workspace)
    return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/programs/{id}/reports/{report_pk}/export.pdf",
    {
      params: {
        header: { "X-Workspace": workspace },
        path: { id: program, report_pk: reportId },
      },
      parseAs: "arrayBuffer",
    },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Rapport introuvable." },
      { status: response.status || 502 },
    );
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        response.headers.get("Content-Disposition") ??
        'attachment; filename="rapport.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
