/** Adresse publique du site (images de partage, plan du site). À changer avec VITE_SITE_URL. */
export const SITE_URL = (
  (import.meta.env["VITE_SITE_URL"] as string | undefined) ?? "https://pestai.africa"
).replace(/\/$/, "");
