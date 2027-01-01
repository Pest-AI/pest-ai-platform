"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";

import { sidebarCookie } from "@/lib/sidebar";

/**
 * Lot 26F : bouton de la barre du haut (écran large) qui réduit la barre latérale aux icônes,
 * ou l'agrandit. Icône seule ; le libellé apparaît au survol et reste lu par les lecteurs d'écran.
 * Change l'attribut `data-nav` de la coquille (le style suit, sans recharger la page)
 * et garde le choix dans un cookie pour les pages suivantes.
 */
export function SidebarToggle({
  initialCollapsed,
}: {
  initialCollapsed: boolean;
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
      aria-label={label}
      title={label}
      className="-ml-1.5 hidden h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-gold transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:outline-none lg:inline-flex [&_svg]:text-gold"
      >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
