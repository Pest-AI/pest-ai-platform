import { X } from "lucide-react";
import Link from "next/link";

/** Lot 41 : liste filtrée sur une culture (lien « Référentiel » d'une culture confiée). */
export function CultureFilter({
  culture,
  name,
  href,
}: {
  culture: string;
  name?: string;
  href: string;
}) {
  if (!culture) return null;
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2 text-[13.5px]">
      <span className="inline-flex h-8 items-center rounded-xl bg-deep px-3 font-semibold text-white">
        Culture : {name ?? culture}
      </span>
      <Link
        href={href}
        className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
      >
        <X className="size-3.5" aria-hidden /> Toutes les cultures
      </Link>
    </p>
  );
}

/** Code de culture lu dans l'adresse (vide s'il est invalide). */
export function cultureParam(value?: string) {
  return /^[a-z_]{2,32}$/.test(value ?? "") ? (value as string) : "";
}
