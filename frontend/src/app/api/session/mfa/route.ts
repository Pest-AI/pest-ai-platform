/** POST /api/session/mfa : code de double authentification (comptes console) ; ouvre la session. */
import type { NextRequest } from "next/server";

import { API_BASE_URL } from "@/lib/config";
import { isSameOrigin, seeOther } from "@/lib/http";
import { type SessionTokens, openSession } from "@/lib/open-session";
import { MFA_COOKIE, RECOVERY_COOKIE, RECOVERY_MAX_AGE, RECOVERY_PATH, cookieOptions } from "@/lib/session";

type VerifyResponse = SessionTokens & { recovery_codes?: string[] | null };

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new Response("Origine refusée.", { status: 403 });
  const raw = request.cookies.get(MFA_COOKIE)?.value ?? "";
  const expired = () => {
    const response = seeOther(request, "/connexion?erreur=etape");
    response.cookies.delete(MFA_COOKIE);
    return response;
  };
  if (!raw.includes(".")) return expired();

  const form = await request.formData();
  const recovery = form.get("secours") === "1";
  const code = String(form.get("code") ?? "").trim().slice(0, 32);
  const back = (reason: string) => seeOther(request, `/connexion/verification?erreur=${reason}${recovery ? "&secours=1" : ""}`);
  if (!code) return back(recovery ? "secours" : "code");

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/verify/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfa_token: raw.slice(2), code }),
      cache: "no-store",
    });
  } catch {
    return back("serveur");
  }
  if (res.status === 401) return expired();
  if (res.status === 429) return back("tentatives");
  if (res.status === 400) return back(recovery ? "secours" : "code");
  if (!res.ok) return back("serveur");

  const body = (await res.json()) as VerifyResponse;
  const codes = body.recovery_codes ?? null;
  const opened = await openSession(request, body, codes?.length ? RECOVERY_PATH : "/espaces");
  if (typeof opened === "string") return seeOther(request, `/connexion?erreur=${opened}`);
  opened.cookies.delete(MFA_COOKIE);
  if (codes?.length) {
    // Affichés une seule fois, sur leur page (cookie httpOnly limité à ce chemin, 15 minutes).
    opened.cookies.set(RECOVERY_COOKIE, codes.join(","), { ...cookieOptions(RECOVERY_MAX_AGE), path: RECOVERY_PATH, sameSite: "strict" });
  }
  return opened;
}
