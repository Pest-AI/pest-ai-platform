/**
 * GET /admin/pieces/{programme}/{valeur}/{fichier} : pièce justificative d'une valeur déclarée,
 * lue par PEST AI depuis la console (lot 43C). L'API revérifie le rôle plateforme.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ programId: string; valueId: string; fileId: string }>;
  },
) {
  const { programId, valueId, fileId } = await params;
  if (![programId, valueId, fileId].every((x) => UUID.test(x)))
    return NextResponse.json({ detail: "Pièce introuvable." }, { status: 404 });
  const api = await getApi();
  const { data, response } = await api.GET(
    "/api/v1/platform/programs/{id}/values/{value_pk}/evidence/{file_pk}/",
    {
      params: { path: { id: programId, value_pk: valueId, file_pk: fileId } },
      parseAs: "arrayBuffer",
    },
  );
  if (!data)
    return NextResponse.json(
      { detail: "Pièce introuvable." },
      { status: response.status || 502 },
    );
  return new NextResponse(data as ArrayBuffer, {
    headers: {
      "Content-Type":
        response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
