import { z } from "zod";

export const PROFILES = [
  "Producteur agricole",
  "Coopérative",
  "Agro-industriel / agrobusiness",
  "Institution / ONG",
  "Banque / Assurance",
  "Partenaire technique",
  "Investisseur",
  "Autre",
] as const;

export const SUBJECTS = [
  "Demander une démonstration",
  "Souscrire à une offre",
  "Partenariat",
  "Informations sur PEST AI OS",
  "Presse et communication",
  "Autre",
] as const;

export const DEMO_SUBJECT = SUBJECTS[0];
export const OFFER_SUBJECT = SUBJECTS[1];

/** Offres de la page /offres : le bouton « Choisir » ouvre le contact avec l'offre choisie. */
export const OFFER_CHOICES = [
  { id: "pilote", label: "Tool (pilote)", profile: "Coopérative" },
  { id: "cooperative", label: "Bennoo (coopératives)", profile: "Coopérative" },
  { id: "programme", label: "Dimbali (programmes)", profile: "Institution / ONG" },
  {
    id: "agro-industrie",
    label: "Mbay (agro-industrie)",
    profile: "Agro-industriel / agrobusiness",
  },
  { id: "financement", label: "Kóolute (financement)", profile: "Banque / Assurance" },
] as const;

export type OfferId = (typeof OFFER_CHOICES)[number]["id"];
export const offerById = (id: string | undefined) => OFFER_CHOICES.find((o) => o.id === id);
export const offerUrl = (id: OfferId) => `/contact?offre=${id}`;
/** Every "Demander une démo" button on the site points here. */
export const DEMO_URL = "/contact?motif=demo";

/** Numéro international : « + », indicatif, puis 6 à 14 chiffres (espaces, points, tirets admis). */
export const PHONE_RE = /^\+[1-9](?:[\s.-]?\d){6,14}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Ce que le visiteur a saisi dans le haut de l'accueil : un e-mail ou un téléphone avec indicatif. */
export function contactKind(value: string): "email" | "phone" | null {
  const v = value.trim();
  if (EMAIL_RE.test(v) && v.length <= 255) return "email";
  if (PHONE_RE.test(v)) return "phone";
  return null;
}

export const contactSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Indiquez votre nom et prénom.")
      .max(120, "120 caractères maximum."),
    email: z.union([
      z.literal(""),
      z.string().trim().email("Cette adresse e-mail ne semble pas valide.").max(255),
    ]),
    phone: z
      .union([
        z.literal(""),
        z
          .string()
          .trim()
          .regex(PHONE_RE, "Indiquez le numéro avec son indicatif, par exemple +221 77 000 00 00."),
      ])
      .default(""),
    organization: z.string().trim().max(160, "160 caractères maximum.").optional(),
    profile: z.enum(PROFILES).optional(),
    subject: z.enum(SUBJECTS, { message: "Choisissez l'objet de votre demande." }),
    message: z
      .string()
      .trim()
      .min(10, "Votre message est un peu court (10 caractères minimum).")
      .max(3000, "3000 caractères maximum."),
    source: z.enum(["contact", "accueil"]),
    offer: z.enum(OFFER_CHOICES.map((o) => o.id) as [OfferId, ...OfferId[]]).optional(),
  })
  // Un e-mail ou un téléphone suffit pour être recontacté.
  .refine((d) => d.email !== "" || d.phone !== "", {
    message: "Indiquez une adresse e-mail ou un numéro de téléphone.",
    path: ["email"],
  });

export type ContactInput = z.input<typeof contactSchema>;
