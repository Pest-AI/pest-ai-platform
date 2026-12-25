/**
 * Ressources du site public (lot Ressources) : libellés, catégories et photos, partagés par
 * la rédaction dans la console. Les catégories et les photos sont celles du site.
 */
import type { components } from "@/lib/api/schema";

export type ResourceKind = components["schemas"]["ResourceKindEnum"];
export type ResourceDetail = components["schemas"]["ResourceDetail"];
export type ResourceStatus = "draft" | "scheduled" | "published";

export const KINDS: { key: ResourceKind; label: string; short: string }[] = [
  { key: "blog", label: "Article du blog", short: "Article" },
  { key: "news", label: "Actualité", short: "Actualité" },
];

export const BLOG_CATEGORIES = [
  "Agriculture augmentée",
  "Souveraineté des données agricoles",
  "Intelligence géospatiale",
  "Intelligence artificielle agricole",
  "Finance agricole intelligente",
  "Futur des systèmes agricoles",
] as const;

export const NEWS_CATEGORIES = [
  "Entreprise",
  "Innovation",
  "Produit",
  "Terrain",
  "Partenariats",
  "Événements",
] as const;

export const categoriesFor = (kind: string): readonly string[] =>
  kind === "news" ? NEWS_CATEGORIES : BLOG_CATEGORIES;

/** Photos du site proposées sans import (mêmes clés que site/src/content/resources.ts). */
export const COVER_CHOICES = [
  { key: "aerial-plots", label: "Parcelles vues du ciel", src: "/site-preview/aerial-plots.jpg" },
  { key: "valley", label: "Vallée agricole", src: "/site-preview/valley.jpg" },
  { key: "cooperative", label: "Coopérative", src: "/site-preview/cooperative.jpg" },
] as const;

export const coverSrc = (key: string) =>
  COVER_CHOICES.find((c) => c.key === key)?.src ?? COVER_CHOICES[0].src;

export const STATUSES: { key: ResourceStatus; label: string; tone: string }[] = [
  { key: "draft", label: "Brouillon", tone: "bg-subtle text-muted" },
  { key: "scheduled", label: "Programmée", tone: "bg-info-bg text-info" },
  { key: "published", label: "Publiée", tone: "bg-success-bg text-success" },
];

export const statusInfo = (s: string) =>
  STATUSES.find((x) => x.key === s) ?? STATUSES[0]!;
export const kindInfo = (k: string) => KINDS.find((x) => x.key === k) ?? KINDS[0]!;
export const isKind = (v: string | undefined): v is ResourceKind =>
  KINDS.some((k) => k.key === v);
export const isStatus = (v: string | undefined): v is ResourceStatus =>
  STATUSES.some((s) => s.key === v);

/** Adresse publique d'une ressource sur pestai.africa. */
export const publicUrl = (kind: string, slug: string) =>
  `https://pestai.africa/ressources/${kind === "news" ? "actualites" : "blog"}/${slug}`;

export const DEFAULT_AUTHOR = "Équipe éditoriale PEST AI";
