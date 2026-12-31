"use client";

import { Activity, ArrowRight, GitMerge, LifeBuoy, Package } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { Card } from "@/components/ui/card";
import { INBOX_KINDS, type InboxKind, ageLabel, type buildInbox } from "@/lib/field-inbox";
import { cn } from "@/lib/utils";

// Infère automatiquement le type d'un élément sans le redéfinir à la main
type InboxItem = ReturnType<typeof buildInbox>[number];

const ICONS: Record<InboxKind, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  help: { icon: LifeBuoy, tone: "bg-warning-bg text-warning" },
  declaration: { icon: Package, tone: "bg-brand-50 text-forest" },
  diagnostic: { icon: Activity, tone: "bg-danger-bg text-danger" },
  conflict: { icon: GitMerge, tone: "bg-info-bg text-info" },
};

// Convertit un paramètre URL (?type=diagnostics) en clé interne (InboxKind | "")
function resolveActiveFilter(typeParam: string): string {
  const match = (Object.keys(INBOX_KINDS) as InboxKind[]).find(
    (k) => INBOX_KINDS[k].filter === typeParam,
  );
  return match ? INBOX_KINDS[match].filter : "";
}

export function FieldInboxClient({
  items,
  initialType = "",
}: {
  items: readonly InboxItem[];
  initialType?: string;
}) {
  const activeFilter = resolveActiveFilter(initialType);
  const now = useMemo(() => new Date(), [items, activeFilter]);
 
  // Construction de la liste des onglets : "À traiter" (tout) + chaque type défini dans INBOX_KINDS
  const tabs: Array<{ filter: string;  label: string; href: string }> = [
    { filter: "", label: "À traiter", href: "/suivi"},
    ...(Object.keys(INBOX_KINDS) as InboxKind[]).map((k) => ({
      filter: k,
      label: INBOX_KINDS[k].label,
      href: `/suivi?type=${INBOX_KINDS[k].filter}`
    })),
  ];

  return (
    <>
      {/* <button type="button"> au lieu de <Link> : évite une navigation serveur et garde les données en mémoire */}
      <nav aria-label="Type" className="flex w-fit max-w-full flex-wrap gap-1 rounded-2xl bg-canvas p-1 shadow-card">
        {tabs.map((tab) => {
          const active = tab.filter === activeFilter;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              aria-current={active ? "page" : undefined} 
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors",
                active ? "bg-forest font-bold text-white" : "font-medium hover:bg-surface",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Affichage de la liste filtrée en mémoire (zéro appel API au clic) */}
      {items.length === 0 ? (
        <Card className="mt-4 px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold">Rien à traiter</p>
          <p className="mt-1 text-[13.5px] text-muted">
            L&apos;équipe est à jour. Les observations restent consultables dans l&apos;onglet Observations.
          </p>
        </Card>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Éléments à traiter">
          {items.map((item) => {
            const look = ICONS[item.kind];
            const Icon = look.icon;
            const age = ageLabel(item.createdAt, now);
            return (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.href}
                  className="flex items-center gap-4 rounded-[20px] bg-canvas px-4 py-3.5 shadow-card transition-shadow hover:shadow-pop sm:px-5"
                >
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", look.tone)}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold">{item.title}</span>
                    <span className="block truncate text-[13px] text-muted">{item.detail}</span>
                  </span>
                  <span className={cn("hidden shrink-0 text-[12.5px] font-semibold sm:block", age.late ? "text-warning" : "text-muted")}>
                    {age.label}
                  </span>
                  <span className="hidden h-9 shrink-0 items-center gap-1 rounded-full border border-line-strong px-4 text-[13px] font-bold text-forest sm:inline-flex">
                    {item.action}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
