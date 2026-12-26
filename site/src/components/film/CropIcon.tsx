import { cn } from "@/lib/utils";

/**
 * Icônes des cultures (lot 45) : une forme blanche dans un rond de la couleur de la culture.
 * Le même jeu sert sur toutes les cartes du film, dans les légendes et dans les fiches.
 */

export type CropKey = "riz" | "oignon" | "tomate" | "mais" | "piment";

export const CROP_META: Record<CropKey, { label: string; color: string; svg: string }> = {
  riz: {
    label: "Riz",
    color: "#3a9442",
    svg: '<rect x="11" y="9" width="2" height="12" rx="1"/><ellipse cx="12" cy="5.5" rx="1.7" ry="2.8"/><ellipse cx="8.6" cy="9" rx="1.5" ry="2.5"/><ellipse cx="15.4" cy="9" rx="1.5" ry="2.5"/><ellipse cx="8.6" cy="14" rx="1.5" ry="2.5"/><ellipse cx="15.4" cy="14" rx="1.5" ry="2.5"/>',
  },
  oignon: {
    label: "Oignon",
    color: "#8b5cf6",
    svg: '<rect x="11.2" y="1.5" width="1.6" height="5" rx="0.8"/><path d="M12 5c0 3-6.5 5.5-6.5 10.5a6.5 6.5 0 0 0 13 0C18.5 10.5 12 8 12 5z"/>',
  },
  tomate: {
    label: "Tomate",
    color: "#d64545",
    svg: '<circle cx="12" cy="14" r="7"/><polygon points="12,3 13.6,6.6 17.5,6.2 14.6,8.8 12,7.8 9.4,8.8 6.5,6.2 10.4,6.6"/>',
  },
  mais: {
    label: "Maïs",
    color: "#d99a0b",
    svg: '<ellipse cx="12" cy="10" rx="3.6" ry="7.5"/><path d="M12 22c-4.5-1-7-5-7-9.5 2.5 2 5 5 7 9.5z"/><path d="M12 22c4.5-1 7-5 7-9.5-2.5 2-5 5-7 9.5z"/>',
  },
  piment: {
    label: "Piment",
    color: "#ea580c",
    svg: '<path d="M6.5 7c5 0 11 4.5 11 11.5 0 2-1 3.2-2.2 3.2C14 15.5 10 11 6 10z"/><rect x="5" y="3" width="2" height="6" rx="1"/>',
  },
};

/** L'icône en HTML (marqueurs MapLibre). */
export function cropIconHtml(crop: CropKey, size = 22, ring = true): string {
  const m = CROP_META[crop];
  const inner = Math.round(size * 0.62);
  return `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:9999px;background:${m.color};${
    ring ? "box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.35);" : ""
  }"><svg viewBox="0 0 24 24" width="${inner}" height="${inner}" fill="#fff">${m.svg}</svg></span>`;
}

export function CropIcon({
  crop,
  size = 22,
  ring = false,
  className,
}: {
  crop: CropKey;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const m = CROP_META[crop];
  const inner = Math.round(size * 0.62);
  return (
    <span
      title={m.label}
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        ring && "shadow ring-2 ring-white",
        className,
      )}
      style={{ width: size, height: size, background: m.color }}
    >
      <svg
        viewBox="0 0 24 24"
        width={inner}
        height={inner}
        fill="#fff"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: m.svg }}
      />
    </span>
  );
}
