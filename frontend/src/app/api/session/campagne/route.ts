/** POST /api/session/campagne : mémorise la campagne choisie dans la barre du haut. */
import type { NextRequest } from "next/server";

import { CAMPAIGN_COOKIE, isCampaignValue } from "@/lib/campaign";
import { isSameOrigin, seeOther } from "@/lib/http";
import { REFRESH_MAX_AGE, cookieOptions } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new Response("Origine refusée.", { status: 403 });
  const form = await request.formData();
  const value = String(form.get("campaign") ?? "");
  const back = String(form.get("back") ?? "/tableau-de-bord");
  // Retour sur la page d'origine, sans paramètre de campagne propre à la page.
  const safe = back.startsWith("/") && !back.startsWith("//") ? back : "/tableau-de-bord";
  const url = new URL(safe, "http://x");
  for (const key of ["campagne", "page"]) url.searchParams.delete(key);
  const response = seeOther(request, `${url.pathname}${url.search}`);
  if (isCampaignValue(value)) response.cookies.set(CAMPAIGN_COOKIE, value, cookieOptions(REFRESH_MAX_AGE));
  return response;
}
