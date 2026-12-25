/**
 * Demandes reçues par le site public (lot Site 4B) : libellés et couleurs de la console.
 */
import type { components } from "@/lib/api/schema";

export type WebsiteRequestKind =
  components["schemas"]["WebsiteRequestKindEnum"];
export type WebsiteRequestStatus =
  components["schemas"]["WebsiteRequestStatusEnum"];

export const KINDS: {
  key: WebsiteRequestKind;
  label: string;
  short: string;
}[] = [
  { key: "demo", label: "Demande de démonstration", short: "Démo" },
  { key: "contact", label: "Message de contact", short: "Contact" },
  { key: "supplier", label: "Candidature fournisseur", short: "Fournisseur" },
];

export const STATUSES: {
  key: WebsiteRequestStatus;
  label: string;
  tone: string;
}[] = [
  { key: "new", label: "Nouvelle", tone: "bg-gold-soft text-gold-deep" },
  { key: "in_progress", label: "En cours", tone: "bg-info-bg text-info" },
  { key: "answered", label: "Répondu", tone: "bg-success-bg text-success" },
  { key: "closed", label: "Close", tone: "bg-subtle text-muted" },
  { key: "spam", label: "Indésirable", tone: "bg-danger-bg text-danger" },
];

export const kindInfo = (k: string) =>
  KINDS.find((x) => x.key === k) ?? KINDS[1]!;
export const statusInfo = (s: string) =>
  STATUSES.find((x) => x.key === s) ?? STATUSES[0]!;

export const isKind = (v: string | undefined): v is WebsiteRequestKind =>
  KINDS.some((k) => k.key === v);
export const isStatus = (v: string | undefined): v is WebsiteRequestStatus =>
  STATUSES.some((s) => s.key === v);

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}
