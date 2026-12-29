/**
 * Proxy for client-side Knowledge issue filtering and pagination.
 *
 * The browser calls this route to refresh only the filtered issue page, without
 * navigating or re-rendering the whole Knowledge page. The authenticated API
 * client keeps the session token on the server.
 */
import { NextResponse } from "next/server";

import { getApi } from "@/lib/api/client";
import { isIssueStatusFilter, isIssueType } from "@/lib/knowledge-labels";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawCrop = params.get("crop") ?? "";
  const rawZone = params.get("zone") ?? "";
  const rawStatus = params.get("status") ?? "";
  const rawType = params.get("type") ?? "";

  const status = isIssueStatusFilter(rawStatus) ? rawStatus : undefined;
  const type = isIssueType(rawType) ? rawType : undefined;

  const api = await getApi();
  const { data, response } = await api.GET("/api/v1/knowledge/issues/", {
    params: {
      query: {
        q: (params.get("q") ?? "").trim().slice(0, 80) || undefined,
        crop: /^[a-z_]{2,32}$/.test(rawCrop) ? rawCrop : undefined,
        zone: /^[a-z_]{2,32}$/.test(rawZone) ? rawZone : undefined,
        type,
        status,
        mine: params.get("mine") === "1" ? true : undefined,
        page,
      },
    },
  });

  if (!data) {
    return NextResponse.json(
      { detail: "Impossible de charger les problèmes." },
      { status: response.status || 502 },
    );
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
