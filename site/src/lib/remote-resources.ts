/**
 * Lot Ressources : ressources publiées depuis la console PEST AI (articles du blog et
 * actualités). Côté serveur du site, lecture directe de l'API (API_BASE_URL) ; dans le
 * navigateur, par la route /api/ressources du site. Une API injoignable ne casse rien :
 * le site garde ses articles fondateurs.
 */
export type RemoteResource = {
  kind: "blog" | "news";
  slug: string;
  title: string;
  category: string;
  author: string;
  excerpt: string;
  intro: string;
  sections: { id: string; heading: string; paragraphs: string[]; keyPoints?: string[] }[];
  sources: { label: string; url?: string }[];
  cover_choice: string;
  has_cover_image: boolean;
  cover_version: string;
  cover_alt: string;
  related_slug: string;
  published_at: string;
};

const SLUG = /^[a-z0-9-]{1,120}$/;
const TIMEOUT_MS = 4000;

export const apiBase = () =>
  typeof window === "undefined"
    ? (globalThis.process?.env?.["API_BASE_URL"] ?? "").replace(/\/$/, "")
    : "";

/** Adresse de l'API publique des ressources, sur le serveur du site. */
export function apiPath(query: { kind?: string; slug?: string }) {
  if (query.slug) return `/api/v1/public/resources/${query.slug}/`;
  return `/api/v1/public/resources/${query.kind ? `?kind=${query.kind}` : ""}`;
}

function isResource(v: unknown): v is RemoteResource {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    (r["kind"] === "blog" || r["kind"] === "news") &&
    typeof r["slug"] === "string" &&
    SLUG.test(r["slug"]) &&
    typeof r["title"] === "string" &&
    typeof r["published_at"] === "string" &&
    Array.isArray(r["sections"]) &&
    Array.isArray(r["sources"])
  );
}

async function getJson(query: { kind?: "blog" | "news"; slug?: string }): Promise<unknown> {
  if (query.slug && !SLUG.test(query.slug)) return null;
  let url: string;
  if (typeof window === "undefined") {
    const base = apiBase();
    if (!base) return null;
    url = `${base}${apiPath(query)}`;
  } else {
    const params = new URLSearchParams();
    if (query.kind) params.set("kind", query.kind);
    if (query.slug) params.set("slug", query.slug);
    url = `/api/ressources?${params}`;
  }
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchRemoteList(kind: "blog" | "news"): Promise<RemoteResource[] | null> {
  const data = await getJson({ kind });
  if (!Array.isArray(data)) return null;
  return data.filter(isResource).filter((r) => r.kind === kind);
}

export async function fetchRemoteOne(
  kind: "blog" | "news",
  slug: string,
): Promise<RemoteResource | null> {
  const data = await getJson({ slug });
  return isResource(data) && data.kind === kind ? data : null;
}

/** Couverture importée, servie par le site (même origine). */
export const remoteCoverUrl = (r: RemoteResource) =>
  `/api/couverture-ressource?slug=${encodeURIComponent(r.slug)}&v=${encodeURIComponent(r.cover_version)}`;
