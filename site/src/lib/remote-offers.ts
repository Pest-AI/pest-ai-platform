/**
 * Lot 49 : offres publiées depuis la console PEST AI (la plateforme fait foi). Côté serveur
 * du site, lecture directe de l'API (API_BASE_URL) ; dans le navigateur, par la route
 * /api/offres du site. Une API injoignable ne casse rien : le site garde ses offres écrites.
 */
import { apiBase } from "@/lib/remote-resources";

export type RemoteOffer = {
  code: string;
  brand: string;
  name: string;
  audience: string;
  pitch: string;
  outcomes: string[];
  features: string[];
  terms: [string, string][];
  highlight: string;
  is_available: boolean;
};

export const OFFERS_API_PATH = "/api/v1/public/offers/";
const TIMEOUT_MS = 4000;

const strings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");

function isOffer(v: unknown): v is RemoteOffer {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r["code"] === "string" &&
    /^[a-z0-9-]{1,40}$/.test(r["code"]) &&
    typeof r["name"] === "string" &&
    typeof r["brand"] === "string" &&
    strings(r["outcomes"]) &&
    strings(r["features"]) &&
    Array.isArray(r["terms"]) &&
    (r["terms"] as unknown[]).every((t) => strings(t) && (t as string[]).length === 2)
  );
}

export async function fetchRemoteOffers(): Promise<RemoteOffer[] | null> {
  let url: string;
  if (typeof window === "undefined") {
    const base = apiBase();
    if (!base) return null;
    url = `${base}${OFFERS_API_PATH}`;
  } else {
    url = "/api/offres";
  }
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (!Array.isArray(data)) return null;
    const offers = data.filter(isOffer);
    return offers.length ? offers : null;
  } catch {
    return null;
  }
}
