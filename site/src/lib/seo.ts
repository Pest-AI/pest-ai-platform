import { SITE_URL } from "./site";
import { basePath, enPath, hasEnglish, localeOf } from "@/i18n";

/**
 * Référencement (SEO) : une seule fonction pour l'en-tête de chaque page.
 *
 * Règles suivies (guide Google Search Central) :
 * - un titre unique par page, mots-clés recherchés au début, marque à la fin, environ 60 caractères ;
 * - une description unique de 120 à 160 caractères, qui donne envie de cliquer ;
 * - une adresse canonique absolue (https://pestai.africa/...), la même pour og:url ;
 * - des données structurées schema.org en JSON-LD quand elles décrivent vraiment la page.
 */

export const BRAND = "PEST AI";
export const LEGAL_NAME = "PEST AI SAS";
export const LOGO_URL = `${SITE_URL}/images/pestai-logo.png`;
export const OG_IMAGE = `${SITE_URL}/og.png`;

export const SAME_AS = [
  "https://www.linkedin.com/company/pest-ai.com/",
  "https://www.facebook.com/profile.php?id=61573658607284",
  "https://www.instagram.com/pestai221",
];

export const absoluteUrl = (path: string) =>
  path.startsWith("http") ? path : `${SITE_URL}${path === "/" ? "/" : path}`;

type JsonLd = Record<string, unknown>;

export type PageSeo = {
  /** Chemin de la page, par exemple « /cooperatives ». */
  path: string;
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
  noindex?: boolean;
  jsonLd?: JsonLd | JsonLd[];
  /** Balises propres à la page (date de publication d'un article…). */
  extraMeta?: Array<Record<string, string>>;
};

export function pageHead(p: PageSeo) {
  const url = absoluteUrl(p.path);
  const locale = localeOf(p.path);
  const base = basePath(p.path);
  // Les deux versions d'une page traduite se désignent l'une l'autre (hreflang).
  const alternates = hasEnglish(base)
    ? [
        { rel: "alternate", hrefLang: "fr", href: absoluteUrl(base) },
        { rel: "alternate", hrefLang: "en", href: absoluteUrl(enPath(base)) },
        { rel: "alternate", hrefLang: "x-default", href: absoluteUrl(base) },
      ]
    : [];
  const image = p.image ? absoluteUrl(p.image) : OG_IMAGE;
  const ld = p.jsonLd ? (Array.isArray(p.jsonLd) ? p.jsonLd : [p.jsonLd]) : [];
  return {
    meta: [
      { title: p.title },
      { name: "description", content: p.description },
      ...(p.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      { property: "og:title", content: p.title },
      { property: "og:description", content: p.description },
      { property: "og:url", content: url },
      { property: "og:type", content: p.type ?? "website" },
      { property: "og:locale", content: locale === "en" ? "en_US" : "fr_SN" },
      ...(alternates.length
        ? [{ property: "og:locale:alternate", content: locale === "en" ? "fr_SN" : "en_US" }]
        : []),
      { property: "og:image", content: image },
      ...(p.imageAlt ? [{ property: "og:image:alt", content: p.imageAlt }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: p.title },
      { name: "twitter:description", content: p.description },
      { name: "twitter:image", content: image },
      ...(p.extraMeta ?? []),
    ],
    links: [{ rel: "canonical", href: url }, ...alternates],
    scripts: ld.map((data) => ({
      type: "application/ld+json",
      children: JSON.stringify({ "@context": "https://schema.org", ...data }),
    })),
  };
}

/** L'entreprise : nom, logo, adresse, contact et réseaux (panneau de marque de Google). */
export const ORGANIZATION_LD: JsonLd = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organisation`,
  name: BRAND,
  legalName: LEGAL_NAME,
  url: `${SITE_URL}/`,
  logo: LOGO_URL,
  image: OG_IMAGE,
  description:
    "PEST AI développe PEST AI OS, une plateforme d'intelligence agricole pour les coopératives, les ONG, les agro-industriels et les financeurs en Afrique de l'Ouest : registre des parcelles (AgroID), suivi satellite, conseils validés par des agronomes et score de fiabilité agricole.",
  email: "contact@pestai.africa",
  telephone: "+221706669438",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Cité Vauvert",
    addressLocality: "Saint-Louis",
    addressCountry: "SN",
  },
  areaServed: [
    { "@type": "Country", name: "Sénégal" },
    { "@type": "Place", name: "Afrique de l'Ouest" },
  ],
  identifier: [
    { "@type": "PropertyValue", propertyID: "RCCM", value: "SN.STL.2026.A.3114" },
    { "@type": "PropertyValue", propertyID: "NINEA", value: "013503893" },
  ],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: "+221706669438",
    email: "contact@pestai.africa",
    areaServed: "SN",
    availableLanguage: ["fr", "wo"],
  },
  sameAs: SAME_AS,
  knowsAbout: [
    "Agriculture numérique",
    "Traçabilité agricole",
    "Gestion de coopérative agricole",
    "Imagerie satellite et NDVI",
    "Diagnostic des maladies des cultures",
    "Suivi-évaluation de programmes agricoles",
    "Financement agricole",
  ],
};

/** Le site lui-même, rattaché à l'entreprise. */
export const WEBSITE_LD: JsonLd = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#site`,
  name: BRAND,
  url: `${SITE_URL}/`,
  inLanguage: "fr",
  publisher: { "@id": `${SITE_URL}/#organisation` },
};

/** Le logiciel PEST AI OS (page Produit). Aucun prix : les offres sont sur devis. */
export const SOFTWARE_LD: JsonLd = {
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/produit#logiciel`,
  name: "PEST AI OS",
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Logiciel de gestion agricole",
  operatingSystem: "Web, Android",
  url: `${SITE_URL}/produit`,
  inLanguage: "fr",
  description:
    "Plateforme de gestion et de traçabilité agricole : registre des producteurs et des parcelles (AgroID), application terrain hors ligne, suivi satellite (NDVI), diagnostic des cultures validé par un agronome, rapports bailleurs et score de fiabilité agricole (SFA).",
  featureList: [
    "Registre des producteurs et des parcelles avec AgroID",
    "Application terrain hors ligne",
    "Suivi satellite des parcelles (NDVI)",
    "Diagnostic des cultures par photo validé par un agronome",
    "Conseils en langues locales",
    "Suivi de campagne pour les coopératives",
    "Rapports bailleurs en PDF et Excel",
    "Score de fiabilité agricole (SFA)",
  ],
  publisher: { "@id": `${SITE_URL}/#organisation` },
};

/** Fil d'Ariane (Accueil > page) affiché par Google sous le titre. */
export function breadcrumbLd(
  items: Array<{ name: string; path: string }>,
  locale: "fr" | "en" = "fr",
): JsonLd {
  const home = locale === "en" ? { name: "Home", path: "/en" } : { name: "Accueil", path: "/" };
  return {
    "@type": "BreadcrumbList",
    itemListElement: [home, ...items].map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}

/** Questions fréquentes affichées sur la page (le texte doit être visible tel quel). */
export function faqLd(faqs: Array<{ q: string; a: string }>): JsonLd {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
