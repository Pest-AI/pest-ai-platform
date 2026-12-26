import { Sprout } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Icônes des cultures (lot 45) : une forme blanche dans un rond de la couleur de la culture.
 * Le même jeu sert sur les cartes, dans les légendes, les filtres et les fiches. Une culture
 * sans icône dédiée affiche une pousse sur fond neutre.
 */

type CropMeta = { color: string; svg: string };

export const CROP_ICONS: Record<string, CropMeta> = {
  riz: {
    color: "#3a9442",
    svg: '<rect x="11" y="9" width="2" height="12" rx="1"/><ellipse cx="12" cy="5.5" rx="1.7" ry="2.8"/><ellipse cx="8.6" cy="9" rx="1.5" ry="2.5"/><ellipse cx="15.4" cy="9" rx="1.5" ry="2.5"/><ellipse cx="8.6" cy="14" rx="1.5" ry="2.5"/><ellipse cx="15.4" cy="14" rx="1.5" ry="2.5"/>',
  },
  oignon: {
    color: "#8b5cf6",
    svg: '<rect x="11.2" y="1.5" width="1.6" height="5" rx="0.8"/><path d="M12 5c0 3-6.5 5.5-6.5 10.5a6.5 6.5 0 0 0 13 0C18.5 10.5 12 8 12 5z"/>',
  },
  tomate: {
    color: "#d64545",
    svg: '<circle cx="12" cy="14" r="7"/><polygon points="12,3 13.6,6.6 17.5,6.2 14.6,8.8 12,7.8 9.4,8.8 6.5,6.2 10.4,6.6"/>',
  },
  mais: {
    color: "#d99a0b",
    svg: '<ellipse cx="12" cy="10" rx="3.6" ry="7.5"/><path d="M12 22c-4.5-1-7-5-7-9.5 2.5 2 5 5 7 9.5z"/><path d="M12 22c4.5-1 7-5 7-9.5-2.5 2-5 5-7 9.5z"/>',
  },
  piment: {
    color: "#ea580c",
    svg: '<path d="M6.5 7c5 0 11 4.5 11 11.5 0 2-1 3.2-2.2 3.2C14 15.5 10 11 6 10z"/><rect x="5" y="3" width="2" height="6" rx="1"/>',
  },
  sorgho: {
    color: "#a8572a",
    svg: '<rect x="11" y="10" width="2" height="12" rx="1"/><circle cx="12" cy="4" r="2"/><circle cx="9.3" cy="6.6" r="1.9"/><circle cx="14.7" cy="6.6" r="1.9"/><circle cx="12" cy="8.6" r="2"/><circle cx="9.8" cy="10.6" r="1.6"/><circle cx="14.2" cy="10.6" r="1.6"/>',
  },
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

/** Clé d'icône d'une culture, à partir de son code ou de son nom (« Maïs », « mais »…). */
export function cropIconKey(code: string, name = ""): string | null {
  for (const v of [code, name]) {
    const k = normalize(v);
    if (k in CROP_ICONS) return k;
  }
  return null;
}

export function CropIcon({
  code,
  name = "",
  size = 24,
  className,
}: {
  code: string;
  name?: string;
  size?: number;
  className?: string;
}) {
  const key = cropIconKey(code, name);
  const meta = key ? CROP_ICONS[key] : null;
  const inner = Math.round(size * 0.62);
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        !meta && "bg-forest/10 text-forest",
        className,
      )}
      style={{ width: size, height: size, background: meta?.color }}
    >
      {meta ? (
        <svg
          viewBox="0 0 24 24"
          width={inner}
          height={inner}
          fill="#fff"
          dangerouslySetInnerHTML={{ __html: meta.svg }}
        />
      ) : (
        <Sprout style={{ width: inner, height: inner }} />
      )}
    </span>
  );
}
