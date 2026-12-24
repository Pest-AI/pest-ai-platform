/** POST /api/session/codes-vus : codes de secours notés ; ils ne sont plus affichés. */
import type { NextRequest } from "next/server";

import { isSameOrigin, seeOther } from "@/lib/http";
import { RECOVERY_COOKIE, RECOVERY_PATH } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new Response("Origine refusée.", { status: 403 });
  const response = seeOther(request, "/espaces");
  response.cookies.set(RECOVERY_COOKIE, "", { path: RECOVERY_PATH, maxAge: 0 });
  return response;
}
