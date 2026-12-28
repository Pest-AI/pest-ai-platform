/**
 * Envoi des formulaires du site (lot Site 4B). Le navigateur écrit au serveur du site
 * (`/api/demande`, `/api/candidature`), qui transmet à l'API PEST AI : pas d'adresse d'API ni
 * de règle CORS côté navigateur. Sans API configurée, le formulaire invite à écrire par e-mail.
 */
import { DEMO_SUBJECT, offerById, type ContactInput } from "@/lib/contact";

export const CONTACT_EMAIL = "contact@pestai.africa";
export const OFFLINE_MESSAGE = `L'envoi en ligne est momentanément indisponible. Écrivez-nous à ${CONTACT_EMAIL}.`;
const TOO_MANY = `Trop de demandes envoyées depuis votre connexion. Réessayez dans une heure ou écrivez-nous à ${CONTACT_EMAIL}.`;

/** Premier message d'erreur lisible d'une réponse de l'API. */
export function errorMessage(status: number, body: unknown): string {
  if (status === 429) return TOO_MANY;
  if (status >= 500 || status === 0) return OFFLINE_MESSAGE;
  const first = (v: unknown): string | null => {
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return v.map(first).find(Boolean) ?? null;
    if (v && typeof v === "object") return Object.values(v).map(first).find(Boolean) ?? null;
    return null;
  };
  return first(body) ?? "Votre demande n'a pas pu être envoyée. Vérifiez les champs et réessayez.";
}

async function send(url: string, init: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error(OFFLINE_MESSAGE);
  }
  if (res.ok) return;
  const body: unknown = await res.json().catch(() => null);
  throw new Error(errorMessage(res.status, body));
}

/** Corps envoyé à l'API pour une demande de démo ou un message. */
export function contactBody(data: ContactInput, trap = "") {
  return {
    kind: data.subject === DEMO_SUBJECT ? "demo" : "contact",
    full_name: data.fullName,
    email: data.email,
    phone: data.phone ?? "",
    organization: data.organization ?? "",
    profile: data.profile ?? "",
    // Offre choisie sur /offres : visible dans l'objet, dans la console « Demandes du site ».
    subject: data.offer
      ? `${data.subject} : ${offerById(data.offer)?.label ?? data.offer}`
      : data.subject,
    message: data.message,
    source: data.source,
    consent: true,
    website: trap,
  };
}

export async function submitContact({
  data,
  trap = "",
}: {
  data: ContactInput;
  trap?: string;
}): Promise<void> {
  await send("/api/demande", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contactBody(data, trap)),
  });
}

export async function submitSupplierApplication({ data }: { data: FormData }): Promise<void> {
  await send("/api/candidature", { method: "POST", body: data });
}
