/**
 * Transmission des formulaires du site à l'API PEST AI (lot Site 4B), côté serveur du site.
 * API_BASE_URL : adresse de l'API (variable d'environnement du site, sans secret).
 */
const LIMIT = 40 * 1024 * 1024; // candidatures : 7 documents de 10 Mo au plus, plus les réponses

export async function forward(request: Request, path: string): Promise<Response> {
  const base = (process.env["API_BASE_URL"] ?? "").replace(/\/$/, "");
  if (!base) return Response.json({ detail: "Envoi en ligne non configuré." }, { status: 503 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > LIMIT) return Response.json({ detail: "Envoi trop volumineux." }, { status: 413 });
  // Adresse du visiteur, pour la limite de fréquence de l'API (Vercel la place en tête).
  const ip =
    (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "")
      .split(",")[0]
      ?.trim() ?? "";
  const headers: Record<string, string> = { Accept: "application/json" };
  const type = request.headers.get("content-type");
  if (type) headers["Content-Type"] = type;
  if (ip) headers["X-Forwarded-For"] = ip;
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers,
      body: await request.arrayBuffer(),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    return new Response(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ detail: "API injoignable." }, { status: 502 });
  }
}
