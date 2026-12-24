/**
 * Envoi des formulaires du site (contact, candidature fournisseur).
 *
 * Lot Site 1 (reprise hors Lovable) : l'envoi en ligne est provisoirement fermé ; les
 * formulaires invitent à écrire à contact@pestai.africa. Le lot Site 2 branche ces deux
 * fonctions sur l'API PEST AI.
 */
import type { ContactInput } from "@/lib/contact";

export const CONTACT_EMAIL = "contact@pestai.africa";
export const OFFLINE_MESSAGE = `Le formulaire en ligne revient très bientôt. En attendant, écrivez-nous à ${CONTACT_EMAIL}.`;

export async function submitContact(_args: { data: ContactInput }): Promise<void> {
  throw new Error(OFFLINE_MESSAGE);
}

export async function submitSupplierApplication(_args: { data: FormData }): Promise<void> {
  throw new Error(OFFLINE_MESSAGE);
}
