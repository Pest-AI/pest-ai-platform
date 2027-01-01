"use client";

import { ArrowLeftRight, ChevronDown, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { LogoutButton } from "@/components/logout-button";

/** Menu du profil (barre du haut) : espace actif, équipe, changement d'espace, déconnexion. */
export function UserMenu({
  initials,
  name,
  roleLabel,
  workspaceName,
  links = [],
}: {
  initials: string;
  name: string;
  roleLabel: string;
  workspaceName: string;
  /** Liens en plus dans le menu (Équipe de la coopérative, lot 23). */
  links?: { label: string; href: string }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      // Ne pas fermer quand la fenêtre de déconnexion (hors du menu) est ouverte.
      if (document.querySelector("dialog[open]")) return;
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 rounded-full bg-canvas/95 py-1 pr-2.5 pl-1 text-ink shadow-card lg:py-1 lg:pr-3.5 lg:pl-1 transition-colors hover:bg-canvas sm:pr-3.5"
      >
        <span className="grid size-9 place-items-center rounded-full bg-gold font-display text-[12px] font-extrabold text-deep shrink-0">
          {initials}
        </span>
        <span className="hidden text-[14px] font-semibold lg:inline">{name}</span>
        <ChevronDown className="size-4 text-muted lg:block" aria-hidden />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-[calc(100%+8px)] right-0 z-40 w-[calc(100vw-2rem)] max-w-64 overflow-hidden rounded-2xl bg-canvas text-ink shadow-pop sm:w-64"
        >
          {/* Qui est connecté et dans quel espace : le nom est caché dans le bouton sur mobile. */}
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-[14px] font-semibold">{name}</p>
            <p className="truncate text-[12px] text-muted">
              {roleLabel} · {workspaceName}
            </p>
          </div>
          <div className="p-2 sm:p-2.5">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-brand-100 focus-visible:bg-brand-100 active:bg-brand-100 focus-visible:outline-none active:scale-[0.99] sm:text-[14px]"
              >
                <UsersRound
                  strokeWidth={2.5}
                  className="size-4 shrink-0 text-forest transition-transform group-hover:scale-110 group-hover:text-deep"
                  aria-hidden
                />
                {l.label}
              </Link>
            ))}
            <Link
              href="/espaces"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="group flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-brand-100 focus-visible:bg-brand-100 active:bg-brand-100 focus-visible:outline-none active:scale-[0.99] sm:text-[14px]"
            >
              <ArrowLeftRight
                strokeWidth={2.5}
                className="size-4 shrink-0 text-forest transition-transform group-hover:scale-110 group-hover:text-deep"
                aria-hidden
              />
              Changer d&apos;espace
            </Link>
            <LogoutButton variant="menu" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
