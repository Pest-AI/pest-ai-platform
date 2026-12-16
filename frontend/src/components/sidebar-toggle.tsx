"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";

import { sidebarCookie } from "@/lib/sidebar";
import { cn } from "@/lib/utils";

/**
 * Lot 26F : réduit la barre latérale aux icônes, ou l'agrandit.
 * Change l'attribut `data-nav` de la coquille (le style suit, sans recharger la page)
 * et garde le choix dans un cookie pour les pages suivantes.
 */
export function SidebarToggle({
  initialCollapsed,
  console,
}: {
  initialCollapsed: boolean;
  console: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const label = collapsed ? "Agrandir le menu" : "Réduire le menu";
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next = !collapsed;
    const shell = e.currentTarget.closest<HTMLElement>("[data-shell]");
    if (shell) shell.dataset.nav = next ? "collapsed" : "expanded";
    document.cookie = sidebarCookie(next);
    setCollapsed(next);
    // Les cartes recalculent leur taille une fois la largeur stabilisée.
    window.setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={!collapsed}
      aria-controls="app-sidebar"
      title={label}
      className={cn(
        "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[14px] transition-colors hover:text-white",
        "group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:px-0",
        console
          ? "text-white/60 hover:bg-white/[0.08]"
          : "text-brand-200 hover:bg-brand-800",
      )}
    >
      <Icon className="size-[19px] shrink-0" aria-hidden />
      <span className="truncate group-data-[nav=collapsed]/shell:sr-only">
        {label}
      </span>
    </button>
  );
}
