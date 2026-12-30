/**
 * E-mail de remerciement au candidat, envoyé par Brevo depuis le domaine pestai.africa.
 * Variables d'environnement du site (Vercel) :
 *   BREVO_API_KEY            clé API Brevo (secrète)
 *   RECRUTEMENT_EMAIL_FROM   facultatif, expéditeur (par défaut no-reply@pestai.africa)
 * Les réponses du candidat vont à contact@pestai.africa.
 */

const SITE = "https://pestai.africa";
const LOGO = "https://app.pestai.africa/brand/pest-ai-logo.png";
const REPLY_TO = "contact@pestai.africa";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function thanksEmail(name: string, role: string) {
  const first = firstName(name);
  const subject = `Merci pour votre test, ${first} | PEST AI`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f1f5f0;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#10231a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 8px"><img src="${LOGO}" alt="PEST AI" height="40" style="display:block;height:40px;width:auto;border:0"></td></tr>
<tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.6">
<p style="margin:16px 0">Bonjour ${esc(first)},</p>
<p style="margin:0 0 14px">Merci d'avoir pris le temps de passer le test pour le poste <strong>${esc(role)}</strong> chez PEST AI. Nous avons bien reçu vos réponses.</p>
<p style="margin:0 0 14px">Notre équipe étudie chaque test avec attention et reviendra vers vous par e-mail dans les prochains jours.</p>
<p style="margin:0 0 22px">En attendant, découvrez ce que nous construisons : PEST AI donne à chaque parcelle une identité numérique pour protéger les récoltes et rendre les producteurs finançables.</p>
<p style="margin:0 0 26px"><a href="${SITE}" style="display:inline-block;background:#184429;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">Visiter pestai.africa</a></p>
<p style="margin:0">À très bientôt,<br>L'équipe PEST AI</p>
</td></tr></table>
<p style="max-width:560px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#5b6b62">PEST AI · Saint-Louis, Sénégal · <a href="${SITE}" style="color:#5b6b62">pestai.africa</a></p>
</td></tr></table></body></html>`;
  const text = [
    `Bonjour ${first},`,
    "",
    `Merci d'avoir pris le temps de passer le test pour le poste ${role} chez PEST AI. Nous avons bien reçu vos réponses.`,
    "",
    "Notre équipe étudie chaque test avec attention et reviendra vers vous par e-mail dans les prochains jours.",
    "",
    `En attendant, découvrez ce que nous construisons : ${SITE}`,
    "",
    "À très bientôt,",
    "L'équipe PEST AI",
  ].join("\n");
  return { subject, html, text };
}

/** Envoie l'e-mail ; ne lève jamais d'erreur (la réponse du candidat est déjà enregistrée). */
export async function sendThanksEmail(
  to: { name: string; email: string },
  role: string,
): Promise<boolean> {
  const key = process.env["BREVO_API_KEY"] ?? "";
  if (!key) return false;
  const from = process.env["RECRUTEMENT_EMAIL_FROM"] || "no-reply@pestai.africa";
  const { subject, html, text } = thanksEmail(to.name, role);
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "PEST AI", email: from },
        to: [{ email: to.email, name: to.name }],
        replyTo: { email: REPLY_TO, name: "PEST AI" },
        subject,
        htmlContent: html,
        textContent: text,
        tags: ["recrutement"],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const brevoConfigured = () => Boolean(process.env["BREVO_API_KEY"]);
