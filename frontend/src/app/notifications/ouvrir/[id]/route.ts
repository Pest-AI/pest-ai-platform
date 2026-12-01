/** GET /notifications/ouvrir/{id} : marque la notification comme lue, puis ouvre sa page. */
import { NextResponse, type NextRequest } from "next/server";

import { getApi } from "@/lib/api/client";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallback = new URL("/notifications", request.url);
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(fallback, 303);
  const api = await getApi();
  const { data } = await api.POST("/api/v1/notifications/{id}/read/", { params: { path: { id } } });
  // Seuls des chemins internes du Web OS sont suivis.
  const link = data?.link && data.link.startsWith("/") && !data.link.startsWith("//") ? data.link : "/notifications";
  return NextResponse.redirect(new URL(link, request.url), 303);
}
