/** Lot 43B : cadre de résultats d'un programme (libellés et lecture des formulaires). */
import type { components } from "@/lib/api/schema";

export type CatalogueIndicator = components["schemas"]["Indicator"];
export type Framework = components["schemas"]["Framework"];
export type FrameworkIndicator = components["schemas"]["ProgramIndicator"];
export type ShownValue = components["schemas"]["ShownValue"];

export const LEVELS = [
  { key: "impact", label: "Impact" },
  { key: "outcome", label: "Effet" },
  { key: "output", label: "Produit" },
] as const;

export const FREQUENCY_LABELS: Record<string, string> = {
  monthly: "Mensuelle",
  quarterly: "Trimestrielle",
  semiannual: "Semestrielle",
  annual: "Annuelle",
};

export const CROP_INDICATORS = ["crop-yield", "production"];

/** Valeur d'un indicateur choisi : « code » ou « code:culture ». */
export function itemKey(indicator: string, crop?: string | null): string {
  return crop ? `${indicator}:${crop}` : indicator;
}

const CODE = /^[a-z0-9-]{1,64}$/;
const CROP = /^[a-z0-9_-]{1,32}$/;

/** Les indicateurs envoyés par un formulaire (champs « indicator »), sans doublon. */
export function readItems(
  values: FormDataEntryValue[],
): { indicator: string; crop: string | null }[] {
  const seen = new Set<string>();
  const out: { indicator: string; crop: string | null }[] = [];
  for (const raw of values) {
    const [indicator = "", crop] = String(raw).split(":");
    if (!CODE.test(indicator) || (crop && !CROP.test(crop))) continue;
    const key = itemKey(indicator, crop);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ indicator, crop: crop || null });
  }
  return out.slice(0, 40);
}

/** Une valeur telle qu'on la montre : « Masqué », « — » ou le nombre avec son unité. */
export function showValue(
  v: { value?: string | null; masked?: boolean } | null | undefined,
  unit = "",
): string {
  if (!v) return "—";
  if (v.masked) return "Masqué";
  if (v.value === null || v.value === undefined) return "—";
  const n = Number(v.value);
  const text = Number.isFinite(n)
    ? n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
    : v.value;
  return unit ? `${text} ${unit}` : text;
}

export function monitoringStatus(p: {
  status: string;
  monitoring_started_at?: string | null;
}): { label: string; tone: "neutral" | "warning" | "success" } {
  if (p.status === "closed") return { label: "Clôturé", tone: "neutral" };
  if (p.monitoring_started_at) return { label: "En suivi", tone: "success" };
  return { label: "En préparation", tone: "warning" };
}
