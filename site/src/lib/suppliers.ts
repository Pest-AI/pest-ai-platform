import { z } from "zod";

export const SUPPLIER_TYPES = [
  "Fabricant",
  "Importateur",
  "Distributeur grossiste",
  "Distributeur détaillant",
  "Autre",
] as const;

export const PRODUCT_CATEGORIES = [
  "Engrais et amendements",
  "Semences",
  "Produits phytosanitaires",
  "Biocontrôle et protection des cultures",
  "Autres intrants et solutions agricoles",
] as const;

export const LEGAL_FORMS = [
  "Entreprise individuelle",
  "SARL",
  "SUARL",
  "SA",
  "SAS",
  "GIE",
  "Coopérative",
  "Autre",
] as const;

export const AGRO_ZONES = [
  "Vallée du fleuve Sénégal",
  "Niayes",
  "Bassin arachidier",
  "Zone sylvopastorale",
  "Sénégal oriental",
  "Casamance",
] as const;

export const REGIONS = [
  "Dakar",
  "Diourbel",
  "Fatick",
  "Kaffrine",
  "Kaolack",
  "Kédougou",
  "Kolda",
  "Louga",
  "Matam",
  "Saint-Louis",
  "Sédhiou",
  "Tambacounda",
  "Thiès",
  "Ziguinchor",
] as const;

export const CROPS = [
  "Riz",
  "Oignon",
  "Arachide",
  "Maïs",
  "Mil",
  "Sorgho",
  "Tomate",
  "Pomme de terre",
  "Niébé",
  "Coton",
  "Horticulture (autres légumes)",
  "Arboriculture (mangue, agrumes…)",
] as const;

export const REFERENCE_COUNTS = ["1 à 10", "11 à 50", "51 à 200", "Plus de 200"] as const;

export const DOCUMENT_TYPES = [
  "Catalogue produits",
  "Fiches techniques",
  "Fiches de données de sécurité",
  "Justificatifs d'homologation / autorisation",
  "Registre de commerce (RCCM / NINEA)",
] as const;

export const FILE_GROUPS = [
  {
    key: "catalogue",
    label: "Catalogue (PDF)",
    hint: "PDF, 10 Mo maximum.",
    max: 1,
    accept: "application/pdf",
  },
  {
    key: "fiches",
    label: "Fiches techniques",
    hint: "PDF, JPG ou PNG · 3 fichiers maximum · 10 Mo par fichier.",
    max: 3,
    accept: "application/pdf,image/jpeg,image/png",
  },
  {
    key: "reglementaire",
    label: "Documents réglementaires et justificatifs d'homologation",
    hint: "PDF, JPG ou PNG · 3 fichiers maximum · 10 Mo par fichier.",
    max: 3,
    accept: "application/pdf,image/jpeg,image/png",
  },
] as const;
export type FileGroupKey = (typeof FILE_GROUPS)[number]["key"];

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"];

const req = (msg: string, max = 200) =>
  z.string().trim().min(2, msg).max(max, `${max} caractères maximum.`);

export const step1Schema = z.object({
  companyName: req("Indiquez le nom de l'entreprise."),
  legalForm: z.enum(LEGAL_FORMS, { message: "Choisissez le type de société." }),
  agroZone: z.enum(AGRO_ZONES, { message: "Choisissez votre zone agroécologique." }),
  region: z.enum(REGIONS, { message: "Choisissez votre région." }),
  representativeName: req("Indiquez le nom et prénom du représentant.", 120),
  representativeRole: req("Indiquez la fonction du représentant.", 120),
  email: z.string().trim().email("Cette adresse e-mail ne semble pas valide.").max(255),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s().-]{6,24}$/, "Indiquez un numéro valide, par ex. +221 77 000 00 00."),
  website: z.union([
    z.literal(""),
    z.string().trim().url("Indiquez une adresse complète, par ex. https://exemple.sn").max(255),
  ]),
});

export const step2Schema = z.object({
  supplierType: z.enum(SUPPLIER_TYPES, { message: "Choisissez le type de fournisseur." }),
  productCategories: z
    .array(z.enum(PRODUCT_CATEGORIES))
    .min(1, "Choisissez au moins une catégorie."),
  brands: req("Indiquez les marques distribuées.", 500),
  targetCrops: z.array(z.enum(CROPS)).min(1, "Choisissez au moins une culture."),
  coverageZones: z.array(z.enum(AGRO_ZONES)).min(1, "Choisissez au moins une zone couverte."),
  activityDescription: z
    .string()
    .trim()
    .min(30, "Présentez votre activité en quelques phrases (30 caractères minimum).")
    .max(3000, "3000 caractères maximum."),
});

export const step3Schema = z.object({
  referenceCount: z.enum(REFERENCE_COUNTS, { message: "Choisissez un nombre approximatif." }),
  productsDescription: z
    .string()
    .trim()
    .min(30, "Décrivez vos produits (30 caractères minimum).")
    .max(3000, "3000 caractères maximum."),
  availableDocuments: z.array(z.enum(DOCUMENT_TYPES)),
});

export const step4Schema = z.object({
  accuracyDeclared: z.literal(true, {
    message: "Vous devez certifier l'exactitude des informations.",
  }),
  privacyAccepted: z.literal(true, {
    message: "Vous devez accepter la politique de confidentialité.",
  }),
});

export const supplierSchema = step1Schema.merge(step2Schema).merge(step3Schema).merge(step4Schema);
export type SupplierInput = z.infer<typeof supplierSchema>;

/** Returns an error message for a file, or null when it is acceptable. */
export function fileError(f: { size: number; type: string }) {
  if (!ALLOWED_MIME.includes(f.type)) return "Format non accepté (PDF, JPG ou PNG uniquement).";
  if (f.size > MAX_FILE_BYTES) return "Fichier trop lourd (10 Mo maximum).";
  return null;
}
