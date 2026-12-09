/**
 * Enrôlement d'un producteur par l'agent (lot 19F) : identité, accords, carte producteur.
 * Règles sans écran, testées à part.
 */
import { DEFAULT_COUNTRY, findCountry, toInternationalPhone } from "./phone";

export type ProducerForm = {
  first: string;
  last: string;
  phone: string;
  sex: "female" | "male" | "";
  year: string;
  locality: string;
  household: string;
  workers: string;
  section: string;
  membership: string;
  language: string;
};

export const EMPTY_PRODUCER: ProducerForm = {
  first: "",
  last: "",
  phone: "",
  sex: "",
  year: "",
  locality: "",
  household: "",
  workers: "",
  section: "",
  membership: "",
  language: "fr",
};

export type Consents = { dataUse: true; sms: boolean; coopSharing: boolean; photo: boolean };

const intOrNull = (s: string) => (s.trim() ? Number(s) : null);

/** Première erreur de l'étape « Identité », ou null. */
export function identityError(f: ProducerForm, thisYear = new Date().getFullYear()): string | null {
  if (!f.first.trim() || !f.last.trim()) return "Indiquez le prénom et le nom.";
  const year = intOrNull(f.year);
  if (year !== null && (!Number.isInteger(year) || year < 1900 || year > thisYear - 10)) {
    return "Année de naissance invalide (ex. 1985).";
  }
  const size = intOrNull(f.household);
  const active = intOrNull(f.workers);
  if (size !== null && (!Number.isInteger(size) || size < 1 || size > 200)) return "Taille du ménage invalide.";
  if (active !== null && (!Number.isInteger(active) || active < 0 || active > 200)) return "Nombre d'actifs invalide.";
  if (size !== null && active !== null && active > size) return "Pas plus d'actifs que de personnes dans le ménage.";
  const digits = nationalDigits(f.phone);
  const sn = findCountry(DEFAULT_COUNTRY);
  if (digits && !f.phone.trim().startsWith("+") && !f.phone.trim().startsWith("00") && sn.length && digits.length !== sn.length) {
    return `Téléphone : ${sn.length} chiffres attendus.`;
  }
  return null;
}

function nationalDigits(phone: string): string {
  return phone.replace(/\D/g, "").replace(/^0+/, "");
}

/** Numéro E.164 si le téléphone est complet, sinon "". */
export function phoneE164(phone: string): string {
  const e164 = toInternationalPhone(phone, DEFAULT_COUNTRY);
  return /^\+\d{8,15}$/.test(e164) ? e164 : "";
}

/**
 * Paramètres de la recherche de doublons pendant la saisie : par téléphone complet, ou par
 * nom et village. null : pas encore assez d'informations.
 */
export function duplicateQuery(f: ProducerForm): Record<string, string> | null {
  const phone = phoneE164(f.phone);
  const sn = findCountry(DEFAULT_COUNTRY);
  const complete = phone && (f.phone.trim().startsWith("+") || nationalDigits(f.phone).length === sn.length);
  const named = f.first.trim().length > 1 && f.last.trim().length > 1 && f.locality.trim().length > 1;
  if (!complete && !named) return null;
  return {
    ...(complete ? { phone } : {}),
    ...(named ? { first_name: f.first.trim(), last_name: f.last.trim(), locality: f.locality.trim() } : {}),
  };
}

/** Corps d'enregistrement (`POST /producers/`). */
export function producerPayload(f: ProducerForm, consents: Consents, confirmNew = false) {
  const phone = phoneE164(f.phone);
  return {
    first_name: f.first.trim(),
    last_name: f.last.trim(),
    sex: f.sex || "unspecified",
    birth_year: intOrNull(f.year),
    locality_text: f.locality.trim(),
    preferred_language: f.language || "fr",
    phone_number: phone,
    sms_consent: Boolean(phone) && consents.sms,
    relationship_type: "member",
    membership_number: f.membership.trim(),
    section: f.section.trim(),
    household_size: intOrNull(f.household),
    household_farm_workers: intOrNull(f.workers),
    confirm_new: confirmNew,
  };
}

/** Corps des accords (`POST /producers/{id}/consents/`). */
export function consentPayload(
  consents: Consents,
  hasPhone: boolean,
  audio?: { data: string; mime: string; seconds: number } | null,
) {
  return {
    data_use: true,
    sms: hasPhone && consents.sms,
    coop_sharing: consents.coopSharing,
    recorded_at: new Date().toISOString(),
    ...(audio ? { audio } : {}),
  };
}

/** SMS à envoyer au producteur avec sa carte (depuis le téléphone de l'agent). */
export function cardText(name: string, code: string, organization?: string): string {
  const org = organization ? ` chez ${organization}` : "";
  return `Bonjour ${name}, vous êtes inscrit${org} sur PEST AI. Votre identifiant producteur : ${code}. Gardez-le pour vos démarches.`;
}

/** Lien « sms: » qui ouvre l'application SMS avec le texte prêt. */
export function smsLink(phoneE: string, text: string): string {
  return `sms:${phoneE}?body=${encodeURIComponent(text)}`;
}
