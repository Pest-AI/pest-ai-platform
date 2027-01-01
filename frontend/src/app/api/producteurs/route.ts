/**
 * Proxy for filtered and paginated producer lists.
 *
 * ProducersClient requests only the matching page from this route. It never
 * downloads the full registry or applies new filters to a partial local cache.
 * The workspace and access token remain server-side.
 */
import { NextResponse } from "next/server";

import { currentWorkspace, getApi } from "@/lib/api/client";

const STATUSES = ["active", "inactive"] as const;
const RELATIONSHIPS = ["member", "beneficiary", "client"] as const;
const SEXES = ["female", "male"] as const;

export async function GET(request: Request) {
  const workspace = await currentWorkspace();
  if (!workspace) {
    return NextResponse.json({ detail: "Aucun espace actif." }, { status: 400 });
  }

  const params = new URL(request.url).searchParams;
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const status = STATUSES.find((value) => value === params.get("status"));
  const relationship = RELATIONSHIPS.find(
    (value) => value === params.get("relationship"),
  );
  const sex = SEXES.find((value) => value === params.get("sex"));

  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/producers/", {
    params: {
      header: { "X-Workspace": workspace },
      query: {
        page,
        q: (params.get("q") ?? "").trim().slice(0, 80) || undefined,
        status,
        relationship,
        sex,
      },
    },
  });

  if (!data) {
    return NextResponse.json(
      { detail: "Impossible de charger les producteurs." },
      { status: response.status || 502 },
    );
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}

