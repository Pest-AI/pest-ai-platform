"use client";

import { Activity, ArrowRight, GitMerge, LifeBuoy, Package } from "lucide-react";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { useCategoryFilter } from "@/hooks/use-category-filter";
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

// Fonction définie hors du composant : sa référence reste stable entre les rendus
// (évite de recalculer inutilement les useMemo dans useCategoryFilter)
function getInboxCategory(item: InboxItem): InboxKind {
  return item.kind;
}

// Convertit un paramètre URL (?type=diagnostics) en clé interne (InboxKind | "")
function resolveInitialKind(typeParam: string): InboxKind | "" {
  const match = (Object.keys(INBOX_KINDS) as InboxKind[]).find(
    (k) => INBOX_KINDS[k].filter === typeParam,
  );
  return match ?? "";
}

export function FieldInboxClient({
  items,
  initialType = "",
}: {
  items: readonly InboxItem[];
  initialType?: string;
}) {
  // Initialise le filtre en mémoire à partir des données passées par le serveur
  const { activeKey, setActiveKey, filteredItems, counts, totalCount } = useCategoryFilter(
    items,
    getInboxCategory,
    resolveInitialKind(initialType),
  );

  const now = new Date();

  // Met à jour l'onglet actif en mémoire ET synchronise l'URL sans relancer le Server Component
  function handleSelectTab(nextKind: InboxKind | "") {
    setActiveKey(nextKind);
    const filterSlug = nextKind ? INBOX_KINDS[nextKind].filter : "";
    const nextUrl = filterSlug ? `/suivi?type=${filterSlug}` : "/suivi";
    window.history.replaceState(null, "", nextUrl);
  }

  // Construction de la liste des onglets : "À traiter" (tout) + chaque type défini dans INBOX_KINDS
  const tabs: Array<{ key: InboxKind | ""; label: string; count: number }> = [
    { key: "", label: "À traiter", count: totalCount },
    ...(Object.keys(INBOX_KINDS) as InboxKind[]).map((k) => ({
      key: k,
      label: INBOX_KINDS[k].label,
      count: counts[k] ?? 0,
    })),
  ];

  return (
    <>
      {/* <button type="button"> au lieu de <Link> : évite une navigation serveur et garde les données en mémoire */}
      <nav aria-label="Type" className="flex w-fit max-w-full flex-wrap gap-1 rounded-2xl bg-canvas p-1 shadow-card">
        {tabs.map((tab) => {
          const active = tab.key === activeKey;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => handleSelectTab(tab.key)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors",
                active ? "bg-forest font-bold text-white" : "font-medium hover:bg-surface",
              )}
            >
              {tab.label}
              <span className={cn("tabular font-mono text-[12px]", active ? "text-gold" : "text-muted")}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Affichage de la liste filtrée en mémoire (zéro appel API au clic) */}
      {filteredItems.length === 0 ? (
        <Card className="mt-4 px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold">Rien à traiter</p>
          <p className="mt-1 text-[13.5px] text-muted">
            L&apos;équipe est à jour. Les observations restent consultables dans l&apos;onglet Observations.
          </p>
        </Card>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Éléments à traiter">
          {filteredItems.map((item) => {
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
