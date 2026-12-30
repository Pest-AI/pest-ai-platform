/**
 * Inscription à la lettre d'information : ajout du contact à une liste Brevo, côté serveur.
 * Variables d'environnement du site (Vercel), jamais dans le code :
 *   BREVO_API_KEY              clé API Brevo (secrète)
 *   BREVO_NEWSLETTER_LIST_ID   numéro de la liste Brevo « Lettre d'information »
 * Brevo gère ensuite les envois et le lien de désinscription de chaque e-mail.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function subscribe(request: Request): Promise<Response> {
  const key = process.env["BREVO_API_KEY"] ?? "";
  const listId = Number(process.env["BREVO_NEWSLETTER_LIST_ID"] ?? "");
  if (!key || !Number.isInteger(listId) || listId <= 0)
    return Response.json({ detail: "Inscription pas encore disponible." }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 2000) return Response.json({ detail: "Demande invalide." }, { status: 400 });
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return Response.json({ detail: "Demande invalide." }, { status: 400 });
  }
  // Champ invisible : seul un robot le remplit. On répond comme si tout allait bien.
  if (typeof body["website"] === "string" && body["website"].trim())
    return Response.json({ ok: true });
  const email = typeof body["email"] === "string" ? body["email"].trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 160)
    return Response.json({ detail: "Adresse e-mail invalide." }, { status: 400 });
  if (body["consent"] !== true)
    return Response.json(
      { detail: "Merci d'accepter de recevoir nos actualités." },
      { status: 400 },
    );

  try {
    const res = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, listIds: [listId], updateEnabled: true }),
      signal: AbortSignal.timeout(10_000),
    });
    // 201 : nouveau contact ; 204 : contact existant ajouté à la liste.
    if (!res.ok)
      return Response.json({ detail: "Inscription impossible pour le moment." }, { status: 502 });
  } catch {
    return Response.json({ detail: "Inscription impossible pour le moment." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
