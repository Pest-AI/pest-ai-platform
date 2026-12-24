/**
 * GET /admin/rapports/{programme}/{rapport} : rapport d'un programme en PDF, lu par PEST AI
 * depuis la console (lot 43E : rapport final). L'API revérifie le rôle plateforme.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ programId: string; reportId: string }> },
) {
  const { programId, reportId } = await params;
  if (!UUID.test(programId) || !UUID.test(reportId))
    return NextResponse.json(
      { detail: "Rapport introuvable." },
      { status: 404 },
    );
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/platform/programs/{id}/reports/{report_pk}/export.pdf",
    {
      params: { path: { id: programId, report_pk: reportId } },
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
        'attachment; filename="rapport-final.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
