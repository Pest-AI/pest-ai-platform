/**
 * Composants d'indicateurs (`StatRow`, `Stat`) isolés de `app-shell.tsx`.
 *
 * Pourquoi ce fichier existe :
 * `app-shell.tsx` importe des APIs serveur (`next/headers`), ce qui interdit
 * son import depuis un Client Component (`"use client"`). Isoler `StatRow` et
 * `Stat` ici permet de les utiliser dans des composants interactifs (compteurs
 * qui se mettent à jour à la volée lors de la pagination ou du filtrage côté
 * client) sans erreur de build et sans alourdir le bundle client.
 *
 * Compatibilité :
 * Ils sont ré-exportés depuis `@/components/app-shell` pour que les Server
 * Components existants continuent de fonctionner sans modification.
 */

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type * as React from "react";

import { cn } from "@/lib/utils";

const STAT_ICON_TONES = {
  brand: "bg-deep text-gold",
  gold: "bg-gold text-deep",
  night: "bg-subtle text-night",
} as const;

const STAT_VALUE_TONES = {
  ink: "text-ink",
  success: "text-leaf",
  warning: "text-[#b07d00]",
  forest: "text-forest",
} as const;

/** Indicateur : étiquette, chiffre (police à chasse fixe), précision, icône à droite. */
export function Stat({
  label,
  value,
  unit,
  hint,
  hintTone = "muted",
  valueTone = "ink",
  icon: Icon,
  iconTone = "brand",
  href,
  highlighted = false,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  hintTone?: "muted" | "success" | "warning";
  valueTone?: keyof typeof STAT_VALUE_TONES;
  icon?: React.ComponentType<{ className?: string }>;
  iconTone?: keyof typeof STAT_ICON_TONES;
  href?: string;
  highlighted?: boolean;
}) {
  const cls = cn(
    "group flex h-full min-w-0 flex-col gap-2 rounded-xl bg-canvas p-3.5 py-3 transition-all sm:gap-2.5 sm:px-5 sm:py-4",
    highlighted && "bg-warning-bg/25 ring-2 ring-gold/80",
    href && "border border-transparent hover:border-forest/40 hover:shadow-md hover:shadow-forest/15 active:scale-[0.99]",
    !href && "shadow-card",
  );
  const content = (
    <>
      <span className="flex min-w-0 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          {Icon ? (
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full sm:size-9",
                STAT_ICON_TONES[iconTone],
              )}
              aria-hidden
            >
              <Icon className="size-4 sm:size-4.5" />
            </span>
          ) : null}
          <span
            className={cn(
              "tabular min-w-0 truncate font-display text-[19px] leading-none font-bold sm:text-[24px]",
              highlighted && "rounded-lg bg-gold/25 px-2 py-1 text-deep",
              STAT_VALUE_TONES[valueTone],
            )}
          >
            {value}
            {unit && value !== "—" ? (
              <span className="ml-1 text-[12.5px] font-medium text-muted sm:ml-1.5 sm:text-[14px]">
                {unit}
              </span>
            ) : null}
          </span>
        </span>
        {href ? (
          <ArrowRight
            className="size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-forest sm:size-4"
            aria-hidden
          />
        ) : null}
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-[12.5px] leading-4 font-bold break-words text-ink sm:line-clamp-1 sm:truncate sm:text-[13.5px]">
          {label}
        </span>
        {hint ? (
          <span
            className={cn(
              "mt-0.5 line-clamp-2 text-[11.5px] leading-4 break-words sm:line-clamp-1 sm:truncate sm:text-[12px]",
              hintTone === "success" && "font-medium text-leaf",
              hintTone === "warning" && "font-semibold text-[#9a6b00]",
              hintTone === "muted" && "text-muted/80",
            )}
          >
            {hint}
          </span>
        ) : null}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}

/** Grille d'indicateurs (maquette AI Studio) : 2 colonnes sur mobile, 4 sur grand écran. */
export function StatRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
      {children}
    </div>
  );
}