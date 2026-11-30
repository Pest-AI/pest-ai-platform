"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import type * as React from "react";

/**
 * Tiroir latéral piloté par l'URL : le contenu est rendu côté serveur, l'état
 * « ouvert » est un paramètre de l'adresse. Fermer (Échap, clic à côté, bouton)
 * revient à `closeHref` sans recharger la liste derrière.
 */
export function SideDrawer({
  title,
  subtitle,
  closeHref,
  children,
}: {
  title: string;
  subtitle?: string;
  closeHref: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => router.replace(closeHref, { scroll: false });

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[min(560px,100vw)] overflow-hidden bg-canvas p-0 text-left text-ink shadow-pop backdrop:bg-deep/45 backdrop:backdrop-blur-[2px] open:animate-[drawer-in_220ms_ease-out] motion-reduce:open:animate-none"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-4 bg-deep px-6 py-5 text-white">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-[19px] leading-7 font-bold text-white">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-[13px] font-semibold text-white/65">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-gold"
            aria-label="Fermer"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </dialog>
  );
}
