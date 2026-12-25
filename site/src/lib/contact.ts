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
  "Partenariat",
  "Informations sur PEST AI OS",
  "Presse et communication",
  "Autre",
] as const;

export const DEMO_SUBJECT = SUBJECTS[0];
/** Every "Demander une démo" button on the site points here. */
export const DEMO_URL = "/contact?motif=demo";

export const contactSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Indiquez votre nom et prénom.")
    .max(120, "120 caractères maximum."),
  email: z.string().trim().email("Cette adresse e-mail ne semble pas valide.").max(255),
  organization: z.string().trim().max(160, "160 caractères maximum.").optional(),
  profile: z.enum(PROFILES).optional(),
  subject: z.enum(SUBJECTS, { message: "Choisissez l'objet de votre demande." }),
  message: z
    .string()
    .trim()
    .min(10, "Votre message est un peu court (10 caractères minimum).")
    .max(3000, "3000 caractères maximum."),
  source: z.enum(["contact", "accueil"]),
});

export type ContactInput = z.infer<typeof contactSchema>;
