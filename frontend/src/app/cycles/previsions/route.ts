/**
 * POST /cycles/previsions : prévisions d'un cycle avant de l'enregistrer (ADR-0012) — date de
 * récolte, surface libre sur la période, rendement prévu. Rien n'est enregistré ; l'API revérifie
 * l'espace et crop_cycles.manage.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

type Body = components["schemas"]["CropCycleCreateRequest"];

export async function POST(request: Request) {
  const workspace = await currentWorkspace();
  if (!workspace) return NextResponse.json({ detail: "Aucun espace." }, { status: 400 });
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ detail: "Corps invalide." }, { status: 400 });
  }
  const api = await getApi();
  const { data, error, response } = await api.POST("/api/v1/crop-cycles/preview/", {
    params: { header: { "X-Workspace": workspace } },
    body,
  });
  if (!data) return NextResponse.json(error ?? { detail: "Prévisions indisponibles." }, { status: response.status || 502 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
